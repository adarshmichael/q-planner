// Yearly Planner "Year at a glance" aggregations (pure JS, browser + Node safe)
import { addDays, diffDays, fromDateKey, pad2 } from './dateUtils.js';

const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTHS_LONG = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

export function isLeapYear(year) {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

export function getYearDaysCount(year) {
  return isLeapYear(year) ? 366 : 365;
}

/**
 * Formats a week range using the ACTUAL years of its start and end dates
 * (never mismatches December 2026 dates with a 2027 planner header).
 */
export function formatWeekRangeWithRealYear(weekDays = []) {
  if (!weekDays.length) return '';
  const start = fromDateKey(weekDays[0]);
  const end = fromDateKey(weekDays[weekDays.length - 1]);
  const sy = start.getFullYear();
  const ey = end.getFullYear();
  const s = `${start.getDate()} ${MONTHS_SHORT[start.getMonth()]}`;
  const e = `${end.getDate()} ${MONTHS_SHORT[end.getMonth()]}`;
  if (sy !== ey) {
    return `${s} ${sy} – ${e} ${ey}`;
  }
  return `${s} – ${e} ${ey}`;
}

/**
 * Maps a built-in template ID to its live app module route, if one exists.
 */
export function getLinkedModuleForTemplate(template) {
  if (!template) return null;
  if (template.actionRoute === 'daily' || template.id === 'prod_daily_plan') {
    return { route: 'daily', label: 'Daily Planner' };
  }
  if (template.id === 'yearly_goals') {
    return { route: 'goals', label: 'Goals' };
  }
  if (template.category === 'finance' || String(template.id || '').startsWith('fin_')) {
    return { route: 'finance', label: 'Finance' };
  }
  return null;
}

export function hasSavedPageContent(saved) {
  if (!saved || typeof saved !== 'object') return false;
  if (typeof saved.body === 'string' && saved.body.trim().length > 0) return true;
  if (typeof saved.secondaryBody === 'string' && saved.secondaryBody.trim().length > 0) return true;
  if (Array.isArray(saved.checklist) && saved.checklist.length > 0) return true;
  if (Array.isArray(saved.ledger) && saved.ledger.length > 0) return true;
  return false;
}

/**
 * Builds the 365/366-day heatmap grid aligned by week column & real weekday rows,
 * plus month header column markers.
 */
export function buildYearHeatmap({
  year,
  tasks = [],
  habitLogs = {},
  todayKey,
  weekStartsOn = 1,
}) {
  const yearPrefix = `${year}-`;
  const taskCounts = new Map();
  const habitCounts = new Map();

  for (const t of tasks) {
    if (!t || !t.completed) continue;
    const dk = t.completedDate || t.date || '';
    if (dk.startsWith(yearPrefix)) {
      taskCounts.set(dk, (taskCounts.get(dk) || 0) + 1);
    }
  }

  for (const [dk, log] of Object.entries(habitLogs || {})) {
    if (!dk.startsWith(yearPrefix)) continue;
    const done = Object.values(log?.entries || {}).filter((v) => v && v.done).length;
    if (done > 0) habitCounts.set(dk, done);
  }

  const totalDays = getYearDaysCount(year);
  const startKey = `${year}-01-01`;
  const jan1 = fromDateKey(startKey);
  const leadingBlanks = (jan1.getDay() - weekStartsOn + 7) % 7;

  const cells = [];
  for (let i = 0; i < leadingBlanks; i += 1) {
    cells.push({ empty: true, key: `blank_${i}` });
  }

  let activeDays = 0;
  let maxScore = 1;
  const monthLabels = [];
  const seenMonths = new Set();

  for (let i = 0; i < totalDays; i += 1) {
    const dk = addDays(startKey, i);
    const m = Number(dk.slice(5, 7)) - 1;
    const slotIdx = leadingBlanks + i;
    const colIndex = Math.floor(slotIdx / 7);
    if (!seenMonths.has(m)) {
      seenMonths.add(m);
      monthLabels.push({ monthIndex: m, label: MONTHS_SHORT[m], colIndex });
    }

    const doneTasks = taskCounts.get(dk) || 0;
    const doneHabits = habitCounts.get(dk) || 0;
    const score = doneTasks + doneHabits;
    if (score > 0) activeDays += 1;
    if (score > maxScore) maxScore = score;

    cells.push({
      empty: false,
      key: dk,
      monthIndex: m,
      tasksDone: doneTasks,
      habitsDone: doneHabits,
      score,
      isToday: dk === todayKey,
      isFuture: dk > todayKey,
    });
  }

  const annotated = cells.map((c) => {
    if (c.empty) return c;
    let level = 0;
    if (c.score > 0) {
      const ratio = c.score / maxScore;
      if (ratio < 0.28) level = 1;
      else if (ratio < 0.55) level = 2;
      else if (ratio < 0.82) level = 3;
      else level = 4;
    }
    return { ...c, level };
  });

  const totalColumns = Math.ceil(annotated.length / 7);

  return {
    year,
    totalDays,
    activeDays,
    maxScore,
    totalColumns,
    monthLabels,
    cells: annotated,
  };
}

/**
 * Aggregates real monthly stats for all 12 months of `year`:
 * tasks (completed/total), habit check-ins, focus hours, and spending in INR.
 */
export function buildYearMonthlyCards({
  year,
  tasks = [],
  habitLogs = {},
  focusSessions = [],
  financeEntries = [],
  todayKey,
}) {
  const yearPrefix = `${year}-`;
  const currentYear = Number(String(todayKey || '').slice(0, 4));
  const currentMonth = Number(String(todayKey || '').slice(5, 7)) - 1;

  const cards = MONTHS_SHORT.map((short, index) => ({
    index,
    short,
    full: MONTHS_LONG[index],
    monthKey: `${year}-${pad2(index + 1)}`,
    tasksDone: 0,
    tasksTotal: 0,
    habitsKept: 0,
    focusMinutes: 0,
    focusHours: 0,
    spending: 0,
    income: 0,
    isCurrentMonth: year === currentYear && index === currentMonth,
  }));

  for (const t of tasks) {
    if (!t) continue;
    const dk = t.date || t.dueDate || t.completedDate || '';
    if (dk.startsWith(yearPrefix)) {
      const m = Number(dk.slice(5, 7)) - 1;
      if (m >= 0 && m <= 11) {
        cards[m].tasksTotal += 1;
        if (t.completed) cards[m].tasksDone += 1;
      }
    }
  }

  for (const [dk, log] of Object.entries(habitLogs || {})) {
    if (!dk.startsWith(yearPrefix)) continue;
    const m = Number(dk.slice(5, 7)) - 1;
    if (m >= 0 && m <= 11) {
      const done = Object.values(log?.entries || {}).filter((v) => v && v.done).length;
      cards[m].habitsKept += done;
    }
  }

  for (const s of focusSessions || []) {
    if (!s || s.mode !== 'focus') continue;
    const dk = s.date || '';
    if (!dk.startsWith(yearPrefix)) continue;
    const m = Number(dk.slice(5, 7)) - 1;
    if (m >= 0 && m <= 11) {
      cards[m].focusMinutes += Math.max(0, Number(s.durationMin) || 0);
    }
  }

  for (const e of financeEntries || []) {
    if (!e) continue;
    const dk = e.date || '';
    if (!dk.startsWith(yearPrefix)) continue;
    const m = Number(dk.slice(5, 7)) - 1;
    if (m >= 0 && m <= 11) {
      const amt = Math.max(0, Number(e.amount) || 0);
      if (e.type === 'income') cards[m].income += amt;
      else cards[m].spending += amt;
    }
  }

  let peakActivity = 1;
  const totals = {
    tasksDone: 0,
    tasksTotal: 0,
    habitsKept: 0,
    focusMinutes: 0,
    spending: 0,
    income: 0,
  };

  for (const c of cards) {
    c.focusHours = Math.round((c.focusMinutes / 60) * 10) / 10;
    c.spending = Math.round(c.spending * 100) / 100;
    c.income = Math.round(c.income * 100) / 100;
    const score = c.tasksDone + c.habitsKept + Math.round(c.focusMinutes / 25);
    if (score > peakActivity) peakActivity = score;
    totals.tasksDone += c.tasksDone;
    totals.tasksTotal += c.tasksTotal;
    totals.habitsKept += c.habitsKept;
    totals.focusMinutes += c.focusMinutes;
    totals.spending += c.spending;
    totals.income += c.income;
  }

  totals.focusHours = Math.round((totals.focusMinutes / 60) * 10) / 10;
  totals.spending = Math.round(totals.spending * 100) / 100;
  totals.income = Math.round(totals.income * 100) / 100;

  return {
    months: cards.map((c) => {
      const score = c.tasksDone + c.habitsKept + Math.round(c.focusMinutes / 25);
      return { ...c, activityPct: score > 0 ? Math.max(8, Math.round((score / peakActivity) * 100)) : 0 };
    }),
    totals,
  };
}

/**
 * Collects key dates for `year` from real calendar events + yearly goal target dates.
 * Returns upcoming dates first (sorted soonest -> latest), followed by past dates (most recent first).
 */
export function buildKeyDates({
  year,
  events = [],
  goals = [],
  todayKey,
}) {
  const yearPrefix = `${year}-`;
  const items = [];

  for (const ev of events || []) {
    if (!ev || !(ev.date || '').startsWith(yearPrefix)) continue;
    items.push({
      id: `ev_${ev.id}`,
      source: 'event',
      title: ev.title || 'Event',
      date: ev.date,
      category: ev.category || 'blush',
      location: ev.location || '',
      startTime: ev.startTime || '',
    });
  }

  for (const g of goals || []) {
    if (!g || g.completed || !g.targetDate || !g.targetDate.startsWith(yearPrefix)) continue;
    items.push({
      id: `goal_${g.id}`,
      source: 'goal',
      title: g.title || 'Goal target',
      date: g.targetDate,
      category: g.category || 'lavender',
      scope: g.scope || 'yearly',
    });
  }

  const withCountdown = items.map((item) => {
    const days = diffDays(item.date, todayKey);
    let label = '';
    let tone = 'normal';
    if (days === 0) {
      label = 'Today';
      tone = 'today';
    } else if (days === 1) {
      label = 'Tomorrow';
      tone = 'soon';
    } else if (days > 1 && days <= 14) {
      label = `In ${days}d`;
      tone = 'soon';
    } else if (days > 14) {
      label = `In ${days}d`;
      tone = 'normal';
    } else if (days === -1) {
      label = 'Yesterday';
      tone = 'past';
    } else {
      label = `${Math.abs(days)}d ago`;
      tone = 'past';
    }
    return { ...item, daysUntil: days, countdownLabel: label, tone };
  });

  const upcoming = withCountdown
    .filter((i) => i.daysUntil >= 0)
    .sort((a, b) => a.date.localeCompare(b.date));
  const past = withCountdown
    .filter((i) => i.daysUntil < 0)
    .sort((a, b) => b.date.localeCompare(a.date));

  return { upcoming, past, all: [...upcoming, ...past] };
}
