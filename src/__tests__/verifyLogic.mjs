import assert from 'node:assert/strict';
import {
  addDays,
  diffDays,
  formatTimeDisplay,
  getMonthGrid,
  getTodayKey,
  getWeekDays,
  timeToMinutes,
} from '../utils/dateUtils.js';
import {
  HABIT_XP,
  TASK_XP,
  calculateHabitStreak,
  calculateStreaks,
  calculateWeekHabitStats,
  calculateXP,
  getHabitValueOnDate,
  getNextRecurrenceDate,
} from '../utils/gamification.js';
import { parseQuickAdd } from '../utils/quickAddParser.js';
import { buildDemoData } from '../utils/demoData.js';
import {
  buildExportPayload,
  parseAndValidateImport,
} from '../services/storageService.js';
import { normalizeDailyNote, normalizeHabit, normalizeTask } from '../utils/schemas.js';
import fs from 'node:fs';
import { computeOverlapLayout, snapMinutes } from '../utils/calendarLayout.js';

// 1. Date utils
const today = getTodayKey();
assert.match(today, /^\d{4}-\d{2}-\d{2}$/);
assert.equal(diffDays(addDays(today, 7), today), 7);
assert.equal(addDays('2026-12-31', 1), '2027-01-01');
assert.equal(getWeekDays('2026-12-24', 1).length, 7);
assert.equal(getWeekDays('2026-12-24', 1)[0], '2026-12-21'); // Monday
assert.equal(getWeekDays('2026-12-24', 0)[0], '2026-12-20'); // Sunday
assert.equal(getMonthGrid(2026, 11, 1).length, 42);
assert.equal(timeToMinutes('13:30'), 810);
assert.equal(formatTimeDisplay('13:05', '12h'), '1:05 PM');
assert.equal(formatTimeDisplay('00:30', '12h'), '12:30 AM');
assert.equal(formatTimeDisplay('09:15', '24h'), '09:15');

// 2. XP & undo math (10 per task, 5 per habit)
assert.equal(TASK_XP, 10);
assert.equal(HABIT_XP, 5);

const tasks = [
  { id: 't1', title: 'A', date: today, completed: true, completedDate: today },
  { id: 't2', title: 'B', date: addDays(today, -1), completed: true, completedDate: addDays(today, -1) },
  { id: 't3', title: 'C', date: today, completed: false, completedDate: null },
];
const habitLogs = {
  [today]: { date: today, entries: { h1: { done: true }, h2: { done: true } } },
  [addDays(today, -1)]: { date: addDays(today, -1), entries: { h1: { done: true } } },
  [addDays(today, -2)]: { date: addDays(today, -2), entries: { h1: { done: true } } },
};
const xp = calculateXP(tasks, habitLogs, today);
assert.equal(xp.taskXP, 20);
assert.equal(xp.habitXP, 20);
assert.equal(xp.totalXP, 40);
assert.equal(xp.xpToday, 20); // 1 task today (10) + 2 habits today (10)
assert.equal(xp.level, 1);

// Undo removes XP immediately
const xpAfterUndo = calculateXP(
  [{ ...tasks[0], completed: false, completedDate: null }, tasks[1], tasks[2]],
  { ...habitLogs, [today]: { date: today, entries: { h1: { done: true } } } },
  today
);
assert.equal(xpAfterUndo.totalXP, 25);
assert.equal(xpAfterUndo.xpToday, 5);

// 3. Streaks
const streaks = calculateStreaks(tasks, habitLogs, today);
assert.equal(streaks.currentStreak, 3);
assert.equal(streaks.bestStreak, 3);
assert.equal(calculateHabitStreak('h1', habitLogs, today), 3);
assert.equal(calculateHabitStreak('h2', habitLogs, today), 1);

// Morning grace check: yesterday active, today empty -> streak preserved
const morningStreaks = calculateStreaks(
  [],
  {
    [addDays(today, -1)]: { date: addDays(today, -1), entries: { h1: { done: true } } },
    [addDays(today, -2)]: { date: addDays(today, -2), entries: { h1: { done: true } } },
  },
  today
);
assert.equal(morningStreaks.currentStreak, 2);

// Broken streak: 2 days ago only -> 0
const brokenStreaks = calculateStreaks(
  [],
  { [addDays(today, -2)]: { date: addDays(today, -2), entries: { h1: { done: true } } } },
  today
);
assert.equal(brokenStreaks.currentStreak, 0);
assert.equal(brokenStreaks.bestStreak, 1);

// Week habit stats: null delta when prior week has no logs
const weekDays = getWeekDays(today, 1);
const wkStats = calculateWeekHabitStats([{ id: 'h1' }, { id: 'h2' }], habitLogs, weekDays, today);
assert.equal(wkStats.deltaPct, null);
assert.ok(wkStats.pct >= 0 && wkStats.pct <= 100);

// 4. Empty state starts genuinely zero
const emptyXP = calculateXP([], {}, today);
assert.equal(emptyXP.totalXP, 0);
assert.equal(emptyXP.xpToday, 0);
assert.equal(emptyXP.level, 1);
const emptyStreak = calculateStreaks([], {}, today);
assert.equal(emptyStreak.currentStreak, 0);
assert.equal(emptyStreak.bestStreak, 0);

// 5. Smart quick-add parser
const p1 = parseQuickAdd('Dentist Fri 15:00', today);
assert.equal(p1.kind, 'event');
assert.equal(p1.title, 'Dentist');
assert.equal(p1.startTime, '15:00');
assert.equal(p1.explicitDate, true);

const p2 = parseQuickAdd('Lunch tomorrow 1:30pm', today);
assert.equal(p2.kind, 'event');
assert.equal(p2.title, 'Lunch');
assert.equal(p2.date, addDays(today, 1));
assert.equal(p2.startTime, '13:30');

const p3 = parseQuickAdd('Buy flowers', today);
assert.equal(p3.kind, 'task');
assert.equal(p3.title, 'Buy flowers');
assert.equal(p3.startTime, null);

// 6. Demo data integrity
const demo = buildDemoData(today);
assert.ok(demo.habits.length === 6);
assert.ok(demo.tasks.every((t) => t.isDemo === true));
assert.ok(demo.events.every((e) => e.isDemo === true));
assert.ok(demo.habits.every((h) => h.isDemo === true));
assert.equal(new Set(demo.tasks.map((t) => t.id)).size, demo.tasks.length);
assert.equal(new Set(demo.events.map((e) => e.id)).size, demo.events.length);
assert.equal(new Set(demo.habits.map((h) => h.id)).size, demo.habits.length);

// 7. JSON Export/Import validation
const payload = buildExportPayload({ ...demo, settings: { displayName: 'Maya' } });
const imported = parseAndValidateImport(JSON.stringify(payload));
assert.equal(imported.tasks.length, demo.tasks.length);
assert.equal(imported.events.length, demo.events.length);
assert.equal(imported.habits.length, demo.habits.length);
assert.equal(imported.settings.displayName, 'Maya');
assert.throws(() => parseAndValidateImport('not json'), /not valid JSON/i);
assert.throws(() => parseAndValidateImport('{"foo":"bar"}'), /No Q Planner/i);

// 8. Daily note sleep/steps normalization bounds
const dn = normalizeDailyNote(today, { sleepHours: 7.5, steps: 8420, note: 'Good rest' });
assert.equal(dn.sleepHours, 7.5);
assert.equal(dn.steps, 8420);
const dnClamped = normalizeDailyNote(today, { sleepHours: 99, steps: -100 });
assert.equal(dnClamped.sleepHours, 24);
assert.equal(dnClamped.steps, 0);
const dnEmpty = normalizeDailyNote(today, { sleepHours: null, steps: '' });
assert.equal(dnEmpty.sleepHours, null);
assert.equal(dnEmpty.steps, null);

// 9. Phase 3 recurrence, subtasks, measurable habits & reflection
assert.equal(getNextRecurrenceDate('2026-12-24', 'daily'), '2026-12-25');
assert.equal(getNextRecurrenceDate('2026-12-25', 'weekdays'), '2026-12-28'); // Friday -> Monday
assert.equal(getNextRecurrenceDate('2026-12-24', 'weekly'), '2026-12-31');
assert.equal(getNextRecurrenceDate('2027-01-31', 'monthly'), '2027-02-28');
assert.equal(getNextRecurrenceDate('2026-12-24', 'none'), null);

const nt = normalizeTask({ title: 'Prep deck', priority: true, recurrence: 'weekly', subtasks: [{ title: 'Outline', done: true }, { title: '' }] }, 't_new');
assert.equal(nt.priorityLevel, 'high');
assert.equal(nt.recurrence, 'weekly');
assert.equal(nt.subtasks.length, 1);

const nh = normalizeHabit({ title: 'Read', targetCount: 20, unit: 'pages', frequency: 'weekly', weeklyTarget: 4 }, 'h_new');
assert.equal(nh.frequency, 'weekly');
assert.equal(nh.weeklyTarget, 4);
assert.equal(nh.targetCount, 20);

const dnRef = normalizeDailyNote(today, { reflection: { wins: 'Calm morning', tomorrow: 'Ship Phase 3' } });
assert.equal(dnRef.reflection.wins, 'Calm morning');
assert.equal(dnRef.reflection.drained, '');

const valLog = { [today]: { entries: { h_w: { done: false, value: 3 } } } };
assert.equal(getHabitValueOnDate(valLog, today, 'h_w'), 3);

// 10. Phase 4 calendar overlap layout & minute snapping
assert.equal(snapMinutes(52, 15, 0, 1440), 45);
assert.equal(snapMinutes(53, 15, 0, 1440), 60);
assert.equal(snapMinutes(10, 30, 420, 1320), 420);
assert.equal(snapMinutes(1400, 15, 420, 1320), 1320);

const packed = computeOverlapLayout([
  { id: 'e1', kind: 'event', time: '09:00', durationMin: 60 },
  { id: 'e2', kind: 'event', time: '09:30', durationMin: 60 },
  { id: 'e3', kind: 'event', time: '12:00', durationMin: 60 },
]);
assert.equal(packed.find((x) => x.id === 'e1').colCount, 2);
assert.equal(packed.find((x) => x.id === 'e2').colCount, 2);
assert.notEqual(packed.find((x) => x.id === 'e1').colIndex, packed.find((x) => x.id === 'e2').colIndex);
assert.equal(packed.find((x) => x.id === 'e3').colCount, 1);

// 11. Phase 5 PWA manifest, icons, SW & .gitignore hygiene
const manifest = JSON.parse(fs.readFileSync('public/manifest.webmanifest', 'utf8'));
assert.equal(manifest.display, 'standalone');
assert.equal(manifest.theme_color, '#7D204B');
assert.equal(manifest.start_url, './');
assert.ok(manifest.icons.length >= 3);
for (const ic of manifest.icons) {
  const iconPath = `public/${ic.src.replace('./', '')}`;
  assert.ok(fs.existsSync(iconPath), `Missing icon: ${iconPath}`);
}
assert.ok(fs.existsSync('public/icons/apple-touch-icon.png'));
assert.ok(fs.existsSync('public/sw.js'));
assert.ok(fs.existsSync('.github/workflows/deploy.yml'));

const gitignore = fs.readFileSync('.gitignore', 'utf8');
assert.match(gitignore, /^\.env$/m);
assert.match(gitignore, /^\.env\.\*$/m);
assert.match(gitignore, /^!\.env\.example$/m);

console.log('ALL_CHECKS_PASSED');
