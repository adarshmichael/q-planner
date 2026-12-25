// Q Planner — Quit Habits math & normalization (strictly separate from normal habits, XP & 365 tree)
import { diffDays, getTodayKey } from './dateUtils.js';

export const QUIT_MILESTONES = [
  { days: 1, label: '1 day', note: 'First gentle step' },
  { days: 3, label: '3 days', note: 'Finding your footing' },
  { days: 7, label: '7 days', note: 'One full week' },
  { days: 30, label: '30 days', note: 'A steady month' },
  { days: 90, label: '90 days', note: 'Deep, lasting change' },
];

const DATE_KEY_RE = /^\d{4}-\d{2}-\d{2}$/;

export function normalizeQuitHabit(raw = {}, fallbackId = '') {
  const startDate =
    typeof raw.startDate === 'string' && DATE_KEY_RE.test(raw.startDate)
      ? raw.startDate
      : getTodayKey();

  const slipSet = new Set();
  if (Array.isArray(raw.slipDates)) {
    for (const dk of raw.slipDates) {
      if (typeof dk === 'string' && DATE_KEY_RE.test(dk)) {
        slipSet.add(dk);
      }
    }
  }
  const slipDates = Array.from(slipSet).sort();

  return {
    id: typeof raw.id === 'string' && raw.id ? raw.id : fallbackId,
    title: typeof raw.title === 'string' ? raw.title.trim().slice(0, 140) : '',
    startDate,
    reason: typeof raw.reason === 'string' ? raw.reason.trim().slice(0, 400) : '',
    notes: typeof raw.notes === 'string' ? raw.notes.trim().slice(0, 600) : '',
    slipDates,
    createdAt: raw.createdAt || new Date().toISOString(),
    updatedAt: raw.updatedAt || new Date().toISOString(),
  };
}

/**
 * Computes current streak (days since last slip, or since startDate if no slips yet),
 * preserved best streak across history, and milestone progress.
 */
export function computeQuitStats(habit, todayKey = getTodayKey()) {
  const startDate = habit?.startDate && DATE_KEY_RE.test(habit.startDate) ? habit.startDate : todayKey;
  const slipSet = new Set(
    (Array.isArray(habit?.slipDates) ? habit.slipDates : []).filter((d) => DATE_KEY_RE.test(d))
  );
  const pastSlips = Array.from(slipSet)
    .filter((d) => d <= todayKey)
    .sort();

  if (startDate > todayKey) {
    return {
      daysSinceLastSlip: 0,
      bestStreak: 0,
      lastSlipDate: null,
      slipSet,
      totalSlips: pastSlips.length,
      milestones: QUIT_MILESTONES.map((m) => ({ ...m, reached: false })),
      nextMilestone: QUIT_MILESTONES[0],
      nextMilestonePct: 0,
      isFutureStart: true,
    };
  }

  // Only slips on/after startDate bound segments after starting
  const relevantSlips = pastSlips.filter((d) => d >= startDate);
  const lastSlipDate = relevantSlips.length > 0 ? relevantSlips[relevantSlips.length - 1] : null;
  const daysSinceLastSlip = Math.max(0, diffDays(todayKey, lastSlipDate || startDate));

  // Best streak across startDate -> slip1 -> slip2 -> ... -> todayKey
  let bestStreak = daysSinceLastSlip;
  let anchor = startDate;
  for (const s of relevantSlips) {
    const run = Math.max(0, diffDays(s, anchor));
    if (run > bestStreak) bestStreak = run;
    anchor = s;
  }

  // Milestones use current unbroken streak (daysSinceLastSlip)
  const milestones = QUIT_MILESTONES.map((m) => ({
    ...m,
    reached: daysSinceLastSlip >= m.days,
    achievedEver: bestStreak >= m.days,
  }));
  const nextMilestone = QUIT_MILESTONES.find((m) => daysSinceLastSlip < m.days) || null;
  const nextMilestonePct = nextMilestone
    ? Math.min(100, Math.round((daysSinceLastSlip / nextMilestone.days) * 100))
    : 100;

  return {
    daysSinceLastSlip,
    bestStreak,
    lastSlipDate,
    slipSet,
    totalSlips: pastSlips.length,
    milestones,
    nextMilestone,
    nextMilestonePct,
    isFutureStart: false,
  };
}
