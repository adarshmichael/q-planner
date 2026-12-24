// Q Planner — Real-data XP, level & streak calculations
// Rules:
// - 10 XP per completed task
// - 5 XP per completed habit
// - Streak: consecutive days with at least one completion (task or habit)
// - Undoing a completion automatically removes its XP because totals are derived live.

import { addDays, diffDays, getTodayKey } from './dateUtils.js';

export const TASK_XP = 10;
export const HABIT_XP = 5;
export const XP_PER_LEVEL = 100;

const STAGE_NAMES = [
  'Seed',
  'Sprout',
  'Bud',
  'Blossom',
  'Branch',
  'Grove',
  'Canopy',
  'Orchard',
  'Sakura',
  'Everbloom',
];

export function getStageName(level) {
  const idx = Math.min(STAGE_NAMES.length - 1, Math.max(0, level - 1));
  return STAGE_NAMES[idx];
}

export function isHabitDoneOnDate(habitLogs, dateKey, habitId) {
  return Boolean(habitLogs?.[dateKey]?.entries?.[habitId]?.done);
}

export function getCompletedHabitIdsOnDate(habitLogs, dateKey) {
  const entries = habitLogs?.[dateKey]?.entries || {};
  return Object.keys(entries).filter((id) => entries[id]?.done);
}

export function calculateXP(tasks = [], habitLogs = {}, todayKey = getTodayKey()) {
  let taskXP = 0;
  let taskXPToday = 0;
  let completedTasksCount = 0;
  let completedTasksToday = 0;

  for (const t of tasks) {
    if (t.completed) {
      taskXP += TASK_XP;
      completedTasksCount += 1;
      const doneDate = t.completedDate || t.date;
      if (doneDate === todayKey) {
        taskXPToday += TASK_XP;
        completedTasksToday += 1;
      }
    }
  }

  let habitXP = 0;
  let habitXPToday = 0;
  let completedHabitsTotal = 0;
  let completedHabitsToday = 0;

  for (const [dateKey, log] of Object.entries(habitLogs || {})) {
    const entries = log?.entries || {};
    for (const val of Object.values(entries)) {
      if (val?.done) {
        habitXP += HABIT_XP;
        completedHabitsTotal += 1;
        if (dateKey === todayKey) {
          habitXPToday += HABIT_XP;
          completedHabitsToday += 1;
        }
      }
    }
  }

  const totalXP = taskXP + habitXP;
  const xpToday = taskXPToday + habitXPToday;
  const level = Math.floor(totalXP / XP_PER_LEVEL) + 1;
  const xpInLevel = totalXP % XP_PER_LEVEL;
  const xpToNext = XP_PER_LEVEL - xpInLevel;
  const levelProgressPct = Math.round((xpInLevel / XP_PER_LEVEL) * 100);

  return {
    totalXP,
    xpToday,
    taskXP,
    habitXP,
    completedTasksCount,
    completedTasksToday,
    completedHabitsTotal,
    completedHabitsToday,
    level,
    stageName: getStageName(level),
    xpInLevel,
    xpToNext,
    levelProgressPct,
  };
}

export function calculateStreaks(tasks = [], habitLogs = {}, todayKey = getTodayKey()) {
  const activeDates = new Set();

  for (const t of tasks) {
    if (t.completed) {
      const d = t.completedDate || t.date;
      if (d && /^\d{4}-\d{2}-\d{2}$/.test(d)) activeDates.add(d);
    }
  }

  for (const [dateKey, log] of Object.entries(habitLogs || {})) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) continue;
    const entries = log?.entries || {};
    if (Object.values(entries).some((v) => v?.done)) {
      activeDates.add(dateKey);
    }
  }

  if (activeDates.size === 0) {
    return {
      currentStreak: 0,
      bestStreak: 0,
      activeDays: activeDates,
      totalActiveDays: 0,
    };
  }

  // Current streak: start from today if active, otherwise yesterday (so morning doesn't reset streak)
  let currentStreak = 0;
  let cursor = activeDates.has(todayKey) ? todayKey : addDays(todayKey, -1);
  if (activeDates.has(cursor)) {
    while (activeDates.has(cursor)) {
      currentStreak += 1;
      cursor = addDays(cursor, -1);
    }
  }

  // Best streak across all active dates
  const sorted = Array.from(activeDates).sort();
  let bestStreak = 1;
  let run = 1;
  for (let i = 1; i < sorted.length; i += 1) {
    if (diffDays(sorted[i], sorted[i - 1]) === 1) {
      run += 1;
      if (run > bestStreak) bestStreak = run;
    } else {
      run = 1;
    }
  }

  return {
    currentStreak,
    bestStreak,
    activeDays: activeDates,
    totalActiveDays: activeDates.size,
  };
}

export function calculateHabitStreak(habitId, habitLogs = {}, todayKey = getTodayKey()) {
  let streak = 0;
  let cursor = isHabitDoneOnDate(habitLogs, todayKey, habitId) ? todayKey : addDays(todayKey, -1);
  while (isHabitDoneOnDate(habitLogs, cursor, habitId)) {
    streak += 1;
    cursor = addDays(cursor, -1);
  }
  return streak;
}

export function getHabitEntry(habitLogs, dateKey, habitId) {
  return habitLogs?.[dateKey]?.entries?.[habitId] || null;
}

export function getHabitValueOnDate(habitLogs, dateKey, habitId) {
  const entry = getHabitEntry(habitLogs, dateKey, habitId);
  if (!entry) return 0;
  if (typeof entry.value === 'number' && Number.isFinite(entry.value)) return entry.value;
  return entry.done ? 1 : 0;
}

export function getHabitWeekDoneCount(habitId, habitLogs = {}, weekDays = []) {
  return weekDays.reduce((acc, dk) => (isHabitDoneOnDate(habitLogs, dk, habitId) ? acc + 1 : acc), 0);
}

/**
 * Returns the next date key for a recurring task ('YYYY-MM-DD') or null.
 */
export function getNextRecurrenceDate(dateKey, recurrence = 'none') {
  if (!dateKey || !recurrence || recurrence === 'none') return null;
  if (recurrence === 'daily') return addDays(dateKey, 1);
  if (recurrence === 'weekly') return addDays(dateKey, 7);
  if (recurrence === 'weekdays') {
    let next = addDays(dateKey, 1);
    const [y, m, d] = next.split('-').map(Number);
    const dow = new Date(y, m - 1, d).getDay();
    if (dow === 6) next = addDays(next, 2);
    else if (dow === 0) next = addDays(next, 1);
    return next;
  }
  if (recurrence === 'monthly') {
    const [y, m, d] = dateKey.split('-').map(Number);
    const targetMonth = m; // 0-indexed next month
    const lastDayNext = new Date(y, targetMonth + 1, 0).getDate();
    const clampedDay = Math.min(d, lastDayNext);
    const nextDate = new Date(y, targetMonth, clampedDay);
    return `${nextDate.getFullYear()}-${String(nextDate.getMonth() + 1).padStart(2, '0')}-${String(nextDate.getDate()).padStart(2, '0')}`;
  }
  return null;
}

export function calculateHabitTotalDone(habitId, habitLogs = {}) {
  let count = 0;
  for (const log of Object.values(habitLogs || {})) {
    if (log?.entries?.[habitId]?.done) count += 1;
  }
  return count;
}

export function calculateWeekHabitStats(habits = [], habitLogs = {}, weekDays = [], todayKey = getTodayKey()) {
  if (!habits.length || !weekDays.length) {
    return { pct: 0, done: 0, possible: 0, deltaPct: null };
  }

  const activeDaysInWeek = weekDays.filter((d) => d <= todayKey);
  const countedDays = activeDaysInWeek.length > 0 ? activeDaysInWeek : [weekDays[0]];
  const habitIds = new Set(habits.map((h) => h.id));

  let done = 0;
  for (const day of countedDays) {
    const entries = habitLogs?.[day]?.entries || {};
    for (const id of habitIds) {
      if (entries[id]?.done) done += 1;
    }
  }
  const possible = countedDays.length * habits.length;
  const pct = possible > 0 ? Math.round((done / possible) * 100) : 0;

  // Compare to previous week only if previous week actually has logged habit entries
  const prevDays = countedDays.map((d) => addDays(d, -7));
  let prevDone = 0;
  let prevHasAnyLog = false;
  for (const day of prevDays) {
    const entries = habitLogs?.[day]?.entries;
    if (entries && Object.keys(entries).length > 0) prevHasAnyLog = true;
    for (const id of habitIds) {
      if (entries?.[id]?.done) prevDone += 1;
    }
  }
  const prevPossible = prevDays.length * habits.length;
  const prevPct = prevPossible > 0 ? Math.round((prevDone / prevPossible) * 100) : 0;
  const deltaPct = prevHasAnyLog ? pct - prevPct : null;

  return { pct, done, possible, deltaPct };
}
