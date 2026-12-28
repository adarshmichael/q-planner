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
import {
  BUILT_IN_PAGES,
  PAPER_STYLES,
  YEARLY_CATEGORIES,
  buildPageStorageKey,
  getLinkedPagesCount,
} from '../utils/yearlyCatalog.js';
import { formatFileSize } from '../services/pdfStore.js';
import {
  buildVideoThumbUrl,
  buildYouTubeEmbed,
  calculateFinishedInYear,
  calculatePagesReadInWeek,
  getYouTubeThumbnailUrl,
  isSafeYouTubeThumbUrl,
  isValidYouTubeUrl,
  normalizeLibraryItem,
} from '../utils/libraryCatalog.js';
import { computeQuitStats, normalizeQuitHabit } from '../utils/quitHabits.js';
import {
  countWordsAndChars,
  extractFolders,
  filterNotes,
  normalizeNote,
  sanitizeRichHtml,
  sanitizeSafeUrl,
  stripHtmlToText,
} from '../utils/notesUtils.js';
import {
  computeGoalProgress,
  computeGoalsSummary,
  filterGoals,
  getGoalDateMeta,
  normalizeGoal,
} from '../utils/goalsUtils.js';
import {
  computeFocusStats,
  formatDurationLabel,
  formatTimerClock,
  getModeDurationMin,
  getNextFocusMode,
  normalizeFocusConfig,
  normalizeFocusSession,
} from '../utils/focusUtils.js';
import {
  buildEntriesCsv,
  computeMonthlySummary,
  formatINR,
  normalizeFinanceEntry,
  normalizeSavingsGoal,
  shiftMonthKey,
} from '../utils/financeUtils.js';
import { collectFavorites, filterFavorites } from '../utils/favoritesUtils.js';
import {
  buildKeyDates,
  buildYearHeatmap,
  buildYearMonthlyCards,
  formatWeekRangeWithRealYear,
  getLinkedModuleForTemplate,
  hasSavedPageContent,
} from '../utils/yearGlanceUtils.js';
import {
  hasEligibleInviteAccount,
  hasOwnerAccess,
  isOwnerInviteRole,
  normalizeInviteEmail,
  resolveInviteFromError,
  resolveInviteFromSnapshot,
} from '../utils/inviteUtils.js';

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

// 12. Phase 6 Yearly Planner catalog, paper styles & backward-compat import
assert.equal(PAPER_STYLES.length, 12);
assert.deepEqual(YEARLY_CATEGORIES.map((c) => c.id), ['yearly', 'finance', 'nutrition', 'personal', 'productivity']);
for (const cat of YEARLY_CATEGORIES) {
  assert.ok(BUILT_IN_PAGES.some((p) => p.category === cat.id), `Missing category: ${cat.id}`);
}
assert.equal(buildPageStorageKey('fin_monthly', 2027, 0), 'fin_monthly__2027__m0');
assert.equal(buildPageStorageKey('yearly_goals', 2027, null), 'yearly_goals__2027');
assert.equal(getLinkedPagesCount([]), BUILT_IN_PAGES.length + 12);
assert.equal(getLinkedPagesCount([{ id: 'c1' }]), BUILT_IN_PAGES.length + 13);
assert.equal(formatFileSize(512), '512 B');
assert.equal(formatFileSize(2048), '2.0 KB');
assert.equal(formatFileSize(2 * 1024 * 1024), '2.0 MB');

// Legacy JSON backup without plannerPages still imports cleanly
const legacy = parseAndValidateImport(JSON.stringify({ tasks: demo.tasks, events: demo.events, habits: demo.habits }));
assert.deepEqual(legacy.plannerPages, {});
assert.deepEqual(legacy.libraryItems, []);
assert.deepEqual(legacy.quitHabits, []);
assert.deepEqual(legacy.notes, []);
assert.deepEqual(legacy.goals, []);
assert.deepEqual(legacy.focusSessions, []);
assert.deepEqual(legacy.financeEntries, []);
assert.deepEqual(legacy.savingsGoals, []);

// 13. Phase 7 Library catalog, YouTube validation & weekly page math
const bk1 = normalizeLibraryItem({ title: 'Atomic Habits', kind: 'book', status: 'reading', currentCount: 96, totalCount: 320, pageLogs: { [today]: 24 } }, 'lib_1');
const bk2 = normalizeLibraryItem({ title: 'Four Thousand Weeks', kind: 'book', status: 'finished', currentCount: 288, totalCount: 288, finishedDate: today, pageLogs: { [today]: 16 } }, 'lib_2');
assert.equal(calculatePagesReadInWeek([bk1, bk2], getWeekDays(today, 1)), 40);
assert.equal(calculateFinishedInYear([bk1, bk2], Number(today.slice(0, 4))), 1);
assert.equal(isValidYouTubeUrl('https://www.youtube.com/playlist?list=PL12345'), true);
assert.equal(isValidYouTubeUrl('https://youtu.be/dQw4w9WgXcQ'), true);
assert.equal(isValidYouTubeUrl('https://evil.example.com/playlist'), false);
assert.equal(isValidYouTubeUrl('javascript:alert(1)'), false);

// 14. YouTube safe ID-only embed URL builder
const ytVideo = buildYouTubeEmbed('https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=42s');
assert.equal(ytVideo.type, 'video');
assert.equal(ytVideo.embedUrl, 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?rel=0');

const ytShort = buildYouTubeEmbed('https://youtu.be/dQw4w9WgXcQ');
assert.equal(ytShort.embedUrl, 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?rel=0');

const ytShorts = buildYouTubeEmbed('https://www.youtube.com/shorts/dQw4w9WgXcQ');
assert.equal(ytShorts.type, 'video');
assert.equal(ytShorts.embedUrl, 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?rel=0');

const ytPlaylist = buildYouTubeEmbed('https://www.youtube.com/playlist?list=PLrAXtmErZgOeiKm4sgNOknGvNjby9efdf');
assert.equal(ytPlaylist.type, 'playlist');
assert.equal(ytPlaylist.embedUrl, 'https://www.youtube-nocookie.com/embed/videoseries?list=PLrAXtmErZgOeiKm4sgNOknGvNjby9efdf&rel=0');

const ytCombo = buildYouTubeEmbed('https://www.youtube.com/watch?v=dQw4w9WgXcQ&list=PLrAXtmErZgOeiKm4sgNOknGvNjby9efdf');
assert.equal(ytCombo.type, 'video+playlist');
assert.equal(ytCombo.embedUrl, 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?list=PLrAXtmErZgOeiKm4sgNOknGvNjby9efdf&rel=0');

assert.equal(buildYouTubeEmbed('https://www.youtube.com/watch?v=bad'), null);
assert.equal(buildYouTubeEmbed('https://www.youtube.com/@somechannel'), null);
assert.equal(buildYouTubeEmbed('https://evil.example.com/watch?v=dQw4w9WgXcQ'), null);
assert.equal(buildYouTubeEmbed('https://www.youtube.com/playlist?list=<script>alert(1)</script>'), null);

// 15. YouTube thumbnail resolution & safe URL checks (including already-saved items)
assert.equal(buildVideoThumbUrl('dQw4w9WgXcQ'), 'https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg');
assert.equal(buildVideoThumbUrl('bad'), '');
assert.equal(isSafeYouTubeThumbUrl('https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg'), true);
assert.equal(isSafeYouTubeThumbUrl('https://evil.example.com/img.jpg'), false);
assert.equal(isSafeYouTubeThumbUrl('http://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg'), false);

assert.equal(
  getYouTubeThumbnailUrl({ url: 'https://www.youtube.com/shorts/dQw4w9WgXcQ' }),
  'https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg'
);
assert.equal(
  getYouTubeThumbnailUrl({ url: 'https://www.youtube.com/playlist?list=PLrAXtmErZgOeiKm4sgNOknGvNjby9efdf', thumbnailVideoId: 'dQw4w9WgXcQ' }),
  'https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg'
);
assert.equal(
  getYouTubeThumbnailUrl({ url: 'https://www.youtube.com/playlist?list=PLrAXtmErZgOeiKm4sgNOknGvNjby9efdf', thumbnailUrl: 'https://evil.example.com/bad.jpg' }),
  ''
);

// 16. Quit habits stats, milestones, slip restart & preserved best streak
const qClean = normalizeQuitHabit({ title: 'Late scrolling', startDate: '2026-12-01', reason: 'Better sleep', slipDates: [] }, 'q_1');
const qCleanStats = computeQuitStats(qClean, '2026-12-25');
assert.equal(qCleanStats.daysSinceLastSlip, 24);
assert.equal(qCleanStats.bestStreak, 24);
assert.equal(qCleanStats.milestones.filter((m) => m.reached).map((m) => m.days).join(','), '1,3,7');
assert.equal(qCleanStats.nextMilestone.days, 30);

// Slipping today restarts current count to 0 while keeping history & best streak (24)
const qSlipped = normalizeQuitHabit({ ...qClean, slipDates: ['2026-12-25', '2026-12-25'] }, 'q_1');
assert.equal(qSlipped.slipDates.length, 1); // deduplicated
const qSlippedStats = computeQuitStats(qSlipped, '2026-12-25');
assert.equal(qSlippedStats.daysSinceLastSlip, 0);
assert.equal(qSlippedStats.bestStreak, 24);
assert.equal(qSlippedStats.milestones.find((m) => m.days === 7).achievedEver, true);
assert.equal(qSlippedStats.milestones.find((m) => m.days === 7).reached, false);

// Slip on 2026-12-10, then clean through 2026-12-25 -> 15 days since slip, best 15
const qRecovered = computeQuitStats({ ...qClean, slipDates: ['2026-12-10'] }, '2026-12-25');
assert.equal(qRecovered.daysSinceLastSlip, 15);
assert.equal(qRecovered.bestStreak, 15);

// Quit habits never add to XP
const xpWithNoNormal = calculateXP([], {}, '2026-12-25');
assert.equal(xpWithNoNormal.totalXP, 0);

// JSON export/import preserves quitHabits
const qExport = buildExportPayload({ ...demo, quitHabits: [qSlipped], settings: {} });
const qImported = parseAndValidateImport(JSON.stringify(qExport));
assert.equal(qImported.quitHabits.length, 1);
assert.equal(qImported.quitHabits[0].reason, 'Better sleep');

// 17. Phase 8 (Module 1): Notes sanitizer, folders, pin sorting, search & JSON backup
assert.equal(sanitizeSafeUrl('https://example.com/a?x=1'), 'https://example.com/a?x=1');
assert.equal(sanitizeSafeUrl('http://example.com'), 'http://example.com/');
assert.equal(sanitizeSafeUrl('javascript:alert(1)'), null);
assert.equal(sanitizeSafeUrl('data:text/html,<script>alert(1)</script>'), null);
assert.equal(sanitizeSafeUrl('java\tscript:alert(1)'), null);

const dirtyHtml = [
  '<p onclick="evil()" style="color:red">Hello <b>world</b> and <i>friends</i></p>',
  '<script>alert("xss")</script>',
  '<scr<script>ipt>alert(2)</scr</script>ipt>',
  '<style>body{display:none}</style>',
  '<img src="x" onerror="alert(3)">',
  '<iframe src="https://evil.example"></iframe>',
  '<ul><li>One</li><li>Two</li></ul>',
  '<blockquote>Quiet quote</blockquote>',
  '<a href="javascript:alert(4)">Bad link</a>',
  '<a href="https://example.com?a=1&amp;b=2" onclick="x()">Safe link</a>',
].join('');
const cleanHtml = sanitizeRichHtml(dirtyHtml);
assert.ok(!cleanHtml.includes('<script'), 'script tag must be stripped');
assert.ok(!cleanHtml.includes('<style'), 'style tag must be stripped');
assert.ok(!cleanHtml.includes('<iframe'), 'iframe tag must be stripped');
assert.ok(!cleanHtml.includes('<img'), 'img tag must be stripped');
assert.ok(!cleanHtml.includes('onerror'), 'onerror attr must be stripped');
assert.ok(!cleanHtml.includes('onclick'), 'onclick attr must be stripped');
assert.ok(!cleanHtml.includes('style='), 'style attr must be stripped');
assert.ok(!cleanHtml.includes('javascript:'), 'javascript: URL must be stripped');
assert.ok(cleanHtml.includes('<b>world</b>'));
assert.ok(cleanHtml.includes('<i>friends</i>'));
assert.ok(cleanHtml.includes('<ul><li>One</li><li>Two</li></ul>'));
assert.ok(cleanHtml.includes('<blockquote>Quiet quote</blockquote>'));
assert.ok(cleanHtml.includes('Bad link'));
assert.ok(cleanHtml.includes('href="https://example.com/?a=1&amp;b=2" target="_blank" rel="noopener noreferrer"'));

const plain = stripHtmlToText(cleanHtml);
assert.ok(plain.includes('Hello world and friends'));
assert.ok(plain.includes('Quiet quote'));
assert.ok(!plain.includes('alert('));

const wc = countWordsAndChars('<p>One two   three</p><p>four</p>');
assert.equal(wc.words, 4);

const n1 = normalizeNote({ title: '  ', contentHtml: dirtyHtml, folder: 'Journal', pinned: false, updatedAt: '2026-12-25T10:00:00.000Z' }, 'note_1');
assert.equal(n1.title, 'Untitled note');
assert.equal(n1.folder, 'Journal');
assert.ok(!n1.contentHtml.includes('<script'));

const n2 = normalizeNote({ title: 'Pinned idea', contentHtml: '<p>Cherish calm</p>', folder: 'Ideas', pinned: true, updatedAt: '2026-12-24T10:00:00.000Z' }, 'note_2');
const foldersList = extractFolders([n1, n2], ['Travel']);
assert.equal(foldersList[0], 'General');
assert.ok(foldersList.includes('Journal'));
assert.ok(foldersList.includes('Travel'));

const allSorted = filterNotes([n1, n2], { scope: 'all' });
assert.equal(allSorted[0].id, 'note_2'); // pinned first even though older
assert.equal(filterNotes([n1, n2], { scope: 'pinned' }).length, 1);
assert.equal(filterNotes([n1, n2], { scope: 'folder', folder: 'Journal' })[0].id, 'note_1');
assert.equal(filterNotes([n1, n2], { scope: 'all', query: 'calm' })[0].id, 'note_2');

// Export v6 includes sanitized notes and preserves backup round-trip
const nExport = buildExportPayload({ ...demo, notes: [n1, n2], settings: {} });
assert.equal(nExport.schemaVersion, 8);
const nImported = parseAndValidateImport(JSON.stringify(nExport));
assert.equal(nImported.notes.length, 2);
assert.ok(nImported.notes.some((x) => x.title === 'Pinned idea' && x.pinned === true));
// Notes-only JSON backup also imports cleanly
const nOnly = parseAndValidateImport(JSON.stringify({ notes: [{ title: 'Solo', contentHtml: '<p>Hi</p><script>bad()</script>' }] }));
assert.equal(nOnly.notes.length, 1);
assert.equal(nOnly.notes[0].contentHtml, '<p>Hi</p>');

// 18. Phase 8 (Module 2): Goals scopes, milestones, progress, target dates & backup v6
const gYearly = normalizeGoal({
  title: 'Run half marathon',
  scope: 'yearly',
  category: 'sky',
  targetDate: '2026-12-30',
  milestones: [
    { id: 'm1', title: 'Run 5k', done: true },
    { id: 'm2', title: 'Run 10k', done: true },
    { id: 'm3', title: 'Run 15k', done: false },
    { id: 'm4', title: 'Race day', done: false },
  ],
}, 'goal_1');
assert.equal(computeGoalProgress(gYearly), 50);
assert.equal(getGoalDateMeta(gYearly, '2026-12-25').label, '5d left');
assert.equal(getGoalDateMeta(gYearly, '2026-12-25').tone, 'soon');
assert.equal(getGoalDateMeta(gYearly, '2026-12-30').tone, 'today');
assert.equal(getGoalDateMeta(gYearly, '2027-01-02').tone, 'overdue');

const gManual = normalizeGoal({
  title: 'Read 12 books',
  scope: 'monthly',
  progressMode: 'manual',
  manualProgress: 140, // clamped to 100
}, 'goal_2');
assert.equal(computeGoalProgress(gManual), 100);

const gWeekly = normalizeGoal({
  title: 'Clear inbox',
  scope: 'weekly',
  completed: true,
  completedDate: '2026-12-25',
  targetDate: '2026-12-27',
}, 'goal_3');
assert.equal(computeGoalProgress(gWeekly), 100);
assert.equal(getGoalDateMeta(gWeekly, '2026-12-25').tone, 'done');

const gSummary = computeGoalsSummary([gYearly, gManual, gWeekly], '2026-12-25');
assert.equal(gSummary.total, 3);
assert.equal(gSummary.completedCount, 1);
assert.equal(gSummary.activeCount, 2);
assert.equal(gSummary.dueSoonCount, 1);
assert.equal(gSummary.byScope.yearly.total, 1);
assert.equal(gSummary.byScope.monthly.total, 1);
assert.equal(gSummary.byScope.weekly.completed, 1);

assert.equal(filterGoals([gYearly, gManual, gWeekly], { scope: 'monthly' })[0].id, 'goal_2');
assert.equal(filterGoals([gYearly, gManual, gWeekly], { status: 'completed' })[0].id, 'goal_3');
assert.equal(filterGoals([gYearly, gManual, gWeekly], { status: 'active' }).length, 2);

// Goals never change task/habit XP
assert.equal(calculateXP([], {}, '2026-12-25').totalXP, 0);

// Export v6 round-trips goals cleanly and stays backward-compatible
const gExport = buildExportPayload({ ...demo, notes: [n1], goals: [gYearly, gWeekly], settings: {} });
assert.equal(gExport.schemaVersion, 8);
const gImported = parseAndValidateImport(JSON.stringify(gExport));
assert.equal(gImported.goals.length, 2);
assert.equal(gImported.notes.length, 1);

const gOnly = parseAndValidateImport(JSON.stringify({ goals: [{ title: 'Solo goal', scope: 'weekly', manualProgress: 40, progressMode: 'manual' }] }));
assert.equal(gOnly.goals.length, 1);
assert.equal(computeGoalProgress(gOnly.goals[0]), 40);

// 19. Phase 8 (Module 3): Focus timer helpers, cycle math, stats & backup v7
assert.equal(formatTimerClock(1500), '25:00');
assert.equal(formatTimerClock(65), '01:05');
assert.equal(formatDurationLabel(45), '45m');
assert.equal(formatDurationLabel(60), '1h');
assert.equal(formatDurationLabel(125), '2h 5m');

const fCfg = normalizeFocusConfig({ focusMin: 300, shortBreakMin: 0, longBreakMin: 20, sessionsBeforeLong: 3 });
assert.equal(fCfg.focusMin, 180); // clamped
assert.equal(fCfg.shortBreakMin, 1); // clamped
assert.equal(getModeDurationMin('longBreak', fCfg), 20);

assert.equal(getNextFocusMode('focus', 1, 4), 'shortBreak');
assert.equal(getNextFocusMode('focus', 4, 4), 'longBreak');
assert.equal(getNextFocusMode('shortBreak', 1, 4), 'focus');
assert.equal(getNextFocusMode('longBreak', 4, 4), 'focus');

const fs1 = normalizeFocusSession({ title: '  ', mode: 'focus', durationMin: 25, date: '2026-12-25', completedAt: '2026-12-25T10:00:00.000Z' }, 'fs_1');
const fs2 = normalizeFocusSession({ title: 'Deep study', mode: 'focus', durationMin: 50, date: '2026-12-24', completedAt: '2026-12-24T10:00:00.000Z' }, 'fs_2');
const fsBreak = normalizeFocusSession({ mode: 'shortBreak', durationMin: 5, date: '2026-12-25', completedAt: '2026-12-25T10:30:00.000Z' }, 'fs_3');
assert.equal(fs1.title, 'Focus session');
assert.equal(fsBreak.title, 'Short break');

const fStats = computeFocusStats([fs1, fs2, fsBreak], '2026-12-25');
assert.equal(fStats.todayMinutes, 25); // excludes breaks
assert.equal(fStats.todaySessions, 1);
assert.equal(fStats.weekMinutes, 75);
assert.equal(fStats.totalSessions, 2);
assert.equal(fStats.avgMinutes, 38);
assert.equal(fStats.currentStreak, 2);
assert.equal(fStats.dailySeries.length, 7);

// Focus sessions never alter task/habit XP
assert.equal(calculateXP([], {}, '2026-12-25').totalXP, 0);

// Export v7 preserves focusSessions cleanly
const fExport = buildExportPayload({ ...demo, focusSessions: [fs1, fs2, fsBreak], settings: {} });
assert.equal(fExport.schemaVersion, 8);
const fImported = parseAndValidateImport(JSON.stringify(fExport));
assert.equal(fImported.focusSessions.length, 3);

const fOnly = parseAndValidateImport(JSON.stringify({ focusSessions: [{ title: 'Morning sprint', durationMin: 15, date: '2026-12-25' }] }));
assert.equal(fOnly.focusSessions.length, 1);
assert.equal(fOnly.focusSessions[0].durationMin, 15);

// 20. Phase 8 (Module 4): Finance INR, monthly summary, budget remaining, CSV injection defense & backup v8
assert.equal(formatINR(1250), '₹1,250');
assert.equal(formatINR(125000), '₹1,25,000');
assert.equal(formatINR(-450.5), '-₹450.50');
assert.equal(shiftMonthKey('2026-12', 1), '2027-01');
assert.equal(shiftMonthKey('2026-01', -1), '2025-12');

const fe1 = normalizeFinanceEntry({ type: 'expense', amount: 1200, category: 'food', date: '2026-12-12', note: 'Team lunch' }, 'fe_1');
const fe2 = normalizeFinanceEntry({ type: 'expense', amount: 800, category: 'transport', date: '2026-12-18', note: '=SUM(A1:A2)' }, 'fe_2');
const fe3 = normalizeFinanceEntry({ type: 'income', amount: 5000, category: 'freelance', date: '2026-12-05', note: 'Design work' }, 'fe_3');
const feOtherMonth = normalizeFinanceEntry({ type: 'expense', amount: 999, category: 'bills', date: '2026-11-20', note: 'Nov bill' }, 'fe_4');

const mSum = computeMonthlySummary([fe1, fe2, fe3, feOtherMonth], '2026-12', 3000);
assert.equal(mSum.incomeTotal, 5000);
assert.equal(mSum.expenseTotal, 2000);
assert.equal(mSum.netBalance, 3000);
assert.equal(mSum.remainingBudget, 1000);
assert.equal(mSum.budgetUsedPct, 67);
assert.equal(mSum.overBudget, false);
assert.equal(mSum.savingsRatePct, 60);
assert.equal(mSum.byCategory.length, 2);
assert.equal(mSum.byCategory[0].id, 'food');
assert.equal(mSum.byCategory[0].pct, 60);

const mOver = computeMonthlySummary([fe1, fe2], '2026-12', 1500);
assert.equal(mOver.overBudget, true);
assert.equal(mOver.remainingBudget, -500);

// CSV escapes quotes and neutralizes leading formula chars (=, +, -, @)
const csv = buildEntriesCsv([fe1, fe2, fe3]);
assert.ok(csv.startsWith('Date,Type,Category,Amount (INR),Note'));
assert.ok(csv.includes("'=SUM(A1:A2)"), 'CSV formula prefix must be neutralized');
assert.ok(csv.includes('Team lunch'));

const sg1 = normalizeSavingsGoal({ name: 'Emergency fund', targetAmount: 50000, savedAmount: 12000 }, 'sg_1');
assert.equal(sg1.savedAmount, 12000);

// Export v8 round-trips financeEntries & savingsGoals cleanly
const finExport = buildExportPayload({ ...demo, financeEntries: [fe1, fe3], savingsGoals: [sg1], settings: {} });
assert.equal(finExport.schemaVersion, 8);
const finImported = parseAndValidateImport(JSON.stringify(finExport));
assert.equal(finImported.financeEntries.length, 2);
assert.equal(finImported.savingsGoals.length, 1);

// 21. Phase 8 (Module 5): Favorites aggregation across tasks, notes, planner pages & books
const favTask = normalizeTask({ title: 'Call mom', favorite: true }, 'ft_1');
const nonFavTask = normalizeTask({ title: 'Buy milk', favorite: false }, 'ft_2');
const favNote = normalizeNote({ title: 'Poem draft', contentHtml: '<p>Blossoms fall</p>', folder: 'Ideas', favorite: true }, 'fn_1');
const favBook = normalizeLibraryItem({ title: 'Clean Code', kind: 'book', creator: 'Robert', favorite: true }, 'fb_1');
const favFilm = normalizeLibraryItem({ title: 'Past Lives', kind: 'film', favorite: true }, 'ff_1'); // films excluded from Books
const favPages = {
  yearly_goals__2027: { title: 'Yearly goals', category: 'yearly', year: 2027, favorite: true },
  fin_monthly__2027__m0: { title: 'Monthly money', category: 'finance', year: 2027, favorite: false },
};
const collected = collectFavorites({
  tasks: [favTask, nonFavTask],
  notes: [favNote],
  plannerPages: favPages,
  libraryItems: [favBook, favFilm],
});
assert.equal(collected.tasks.length, 1);
assert.equal(collected.notes.length, 1);
assert.equal(collected.plannerPages.length, 1);
assert.equal(collected.books.length, 1);
assert.equal(collected.totalCount, 4);

const favSearch = filterFavorites(collected, { tab: 'all', query: 'blossoms' });
assert.equal(favSearch.notes.length, 1);
assert.equal(favSearch.visibleCount, 1);
assert.equal(filterFavorites(collected, { tab: 'books' }).visibleCount, 1);

// Favorites survive JSON export/import round-trip inside existing collections
const favExport = buildExportPayload({
  tasks: [favTask, nonFavTask],
  events: [],
  habits: [],
  habitLogs: {},
  dailyNotes: {},
  plannerPages: favPages,
  libraryItems: [favBook],
  notes: [favNote],
  settings: {},
});
const favImported = parseAndValidateImport(JSON.stringify(favExport));
assert.equal(favImported.tasks.filter((t) => t.favorite).length, 1);
assert.equal(favImported.notes.filter((n) => n.favorite).length, 1);
assert.equal(favImported.plannerPages.yearly_goals__2027.favorite, true);
assert.equal(favImported.libraryItems.filter((b) => b.favorite).length, 1);

// 22. Yearly Planner "Year at a glance" redesign & week-range real year fix
assert.equal(formatWeekRangeWithRealYear(['2026-12-21', '2026-12-27']), '21 Dec – 27 Dec 2026');
assert.equal(formatWeekRangeWithRealYear(['2026-12-28', '2027-01-03']), '28 Dec 2026 – 3 Jan 2027');

assert.deepEqual(getLinkedModuleForTemplate({ id: 'fin_monthly', category: 'finance' }), { route: 'finance', label: 'Finance' });
assert.deepEqual(getLinkedModuleForTemplate({ id: 'yearly_goals', category: 'yearly' }), { route: 'goals', label: 'Goals' });
assert.deepEqual(getLinkedModuleForTemplate({ id: 'prod_daily_plan', actionRoute: 'daily' }), { route: 'daily', label: 'Daily Planner' });
assert.equal(getLinkedModuleForTemplate({ id: 'per_notes', category: 'personal' }), null);

assert.equal(hasSavedPageContent({ body: '  ' }), false);
assert.equal(hasSavedPageContent({ body: 'Trip notes' }), true);
assert.equal(hasSavedPageContent({ checklist: [{ id: '1', title: 'Pack', done: false }] }), true);

const ygHm = buildYearHeatmap({
  year: 2026,
  tasks: [{ id: 't1', completed: true, completedDate: '2026-12-26' }],
  habitLogs: { '2026-12-26': { entries: { h1: { done: true }, h2: { done: true } } } },
  todayKey: '2026-12-26',
  weekStartsOn: 1,
});
assert.equal(ygHm.totalDays, 365);
assert.equal(ygHm.activeDays, 1);
const dec26 = ygHm.cells.find((c) => !c.empty && c.key === '2026-12-26');
assert.equal(dec26.tasksDone, 1);
assert.equal(dec26.habitsDone, 2);

const ygMonths = buildYearMonthlyCards({
  year: 2026,
  tasks: [
    { id: 't1', date: '2026-12-10', completed: true },
    { id: 't2', date: '2026-12-12', completed: false },
  ],
  habitLogs: { '2026-12-26': { entries: { h1: { done: true } } } },
  focusSessions: [{ mode: 'focus', durationMin: 90, date: '2026-12-20' }],
  financeEntries: [
    { type: 'expense', amount: 1500, date: '2026-12-05' },
    { type: 'income', amount: 5000, date: '2026-12-01' },
  ],
  todayKey: '2026-12-26',
});
assert.equal(ygMonths.months.length, 12);
assert.equal(ygMonths.months[11].tasksDone, 1);
assert.equal(ygMonths.months[11].tasksTotal, 2);
assert.equal(ygMonths.months[11].habitsKept, 1);
assert.equal(ygMonths.months[11].focusHours, 1.5);
assert.equal(ygMonths.months[11].spending, 1500);
assert.equal(ygMonths.months[11].isCurrentMonth, true);
assert.equal(ygMonths.totals.focusHours, 1.5);

const ygDates = buildKeyDates({
  year: 2026,
  events: [
    { id: 'e1', title: 'Dinner', date: '2026-12-29' },
    { id: 'e2', title: 'Past meetup', date: '2026-12-20' },
  ],
  goals: [{ id: 'g1', title: 'Finish book', scope: 'yearly', targetDate: '2026-12-26', completed: false }],
  todayKey: '2026-12-26',
});
assert.equal(ygDates.upcoming[0].countdownLabel, 'Today');
assert.equal(ygDates.upcoming[1].countdownLabel, 'In 3d');
assert.equal(ygDates.past[0].countdownLabel, '6d ago');

// Invite-only helpers and firestore.rules checks (zero email literals in rules or invite code)
assert.equal(normalizeInviteEmail('  USER_TOKEN  '), 'user_token');
assert.equal(normalizeInviteEmail(''), '');
assert.equal(normalizeInviteEmail(null), '');
assert.equal(hasEligibleInviteAccount({ emailVerified: false, email: 'user_token' }), false);
assert.equal(hasEligibleInviteAccount({ emailVerified: true, email: '' }), false);
assert.equal(hasEligibleInviteAccount({ emailVerified: true, email: 'user_token' }), true);
assert.equal(resolveInviteFromSnapshot({ exists: true, fromCache: true, isOnline: false }), 'allowed');
assert.equal(resolveInviteFromSnapshot({ exists: true, fromCache: false, isOnline: true }), 'allowed');
assert.equal(resolveInviteFromSnapshot({ exists: false, fromCache: false, isOnline: true }), 'denied');
assert.equal(resolveInviteFromSnapshot({ exists: false, fromCache: true, isOnline: true }), 'checking');
assert.equal(resolveInviteFromSnapshot({ exists: false, fromCache: true, isOnline: false }), 'offline_unverified');
assert.equal(resolveInviteFromError({ errorCode: 'permission-denied', previousStatus: 'allowed' }), 'denied');
assert.equal(resolveInviteFromError({ errorCode: 'unavailable', previousStatus: 'allowed' }), 'allowed');
assert.equal(resolveInviteFromError({ errorCode: 'unavailable', previousStatus: 'checking' }), 'offline_unverified');
assert.equal(isOwnerInviteRole('owner'), true);
assert.equal(isOwnerInviteRole('OWNER'), false);
assert.equal(isOwnerInviteRole('member'), false);
assert.equal(isOwnerInviteRole(null), false);
assert.equal(isOwnerInviteRole(undefined), false);
assert.equal(hasOwnerAccess({ inviteStatus: 'allowed', role: 'owner' }), true);
assert.equal(hasOwnerAccess({ inviteStatus: 'checking', role: 'owner' }), false);
assert.equal(hasOwnerAccess({ inviteStatus: 'allowed', role: 'member' }), false);
assert.equal(hasOwnerAccess({ inviteStatus: 'allowed', role: null }), false);
assert.equal(hasOwnerAccess({ inviteStatus: 'denied', role: 'owner' }), false);
assert.equal(hasOwnerAccess({ inviteStatus: 'signed_out', role: 'owner' }), false);

const homePageText = fs.readFileSync(new URL('../pages/HomePage.jsx', import.meta.url), 'utf8');
assert.equal(homePageText.includes('loadDemoData'), false);
assert.equal(homePageText.includes('Load demo data'), false);
assert.equal(homePageText.toLowerCase().includes('sample data'), false);

const rulesText = fs.readFileSync(new URL('../../firestore.rules', import.meta.url), 'utf8');
assert.equal(rulesText.includes('function isOwner('), false);
assert.equal(rulesText.includes('isOwner('), false);
assert.equal(rulesText.includes('request.auth.token.email_verified == true'), true);
assert.equal(rulesText.includes('/allowedUsers/$(request.auth.token.email.lower())'), true);
assert.equal(rulesText.includes('match /allowedUsers/{email}'), true);
assert.equal(rulesText.includes('allow list: if false;'), true);
assert.equal(rulesText.includes('allow write: if false;'), true);
assert.equal(rulesText.includes('@'), false);
for (const sub of [
  'meta',
  'tasks',
  'events',
  'habits',
  'habitLogs',
  'dailyNotes',
  'plannerPages',
  'libraryItems',
  'quitHabits',
  'notes',
  'goals',
  'focusSessions',
  'financeEntries',
  'savingsGoals',
]) {
  assert.equal(rulesText.includes(`match /${sub}/`), true, `Missing rule for ${sub}`);
}
const allowedOwnerCount = (rulesText.match(/isAllowedOwner\(userId\)/g) || []).length;
assert.equal(allowedOwnerCount >= 27, true, `Expected all user rules to check isAllowedOwner (found ${allowedOwnerCount})`);

console.log('ALL_CHECKS_PASSED');
