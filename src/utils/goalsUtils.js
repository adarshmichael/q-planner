// Goals helpers, milestone progress math, and normalizers (browser + Node safe)
import { diffDays } from './dateUtils.js';

export const GOAL_SCOPES = [
  { id: 'yearly', label: 'Yearly', hint: 'Big-picture outcomes for the year' },
  { id: 'monthly', label: 'Monthly', hint: 'Focused targets for this month' },
  { id: 'weekly', label: 'Weekly', hint: 'Concrete intentions for this week' },
];

const VALID_SCOPES = new Set(['yearly', 'monthly', 'weekly']);
const VALID_CATEGORIES = new Set(['blush', 'lavender', 'sky', 'green', 'peach']);
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function clampPct(value) {
  const num = Number(value);
  if (!Number.isFinite(num)) return 0;
  return Math.max(0, Math.min(100, Math.round(num)));
}

export function normalizeMilestone(raw, fallbackId = 'ms_0') {
  const title = String(raw?.title ?? '').trim().slice(0, 140);
  if (!title) return null;
  const targetDate = DATE_RE.test(raw?.targetDate || '') ? raw.targetDate : '';
  return {
    id: String(raw?.id || fallbackId),
    title,
    done: Boolean(raw?.done),
    targetDate,
  };
}

export function normalizeGoal(raw, fallbackId) {
  const nowIso = new Date().toISOString();
  const scope = VALID_SCOPES.has(raw?.scope) ? raw.scope : 'yearly';
  const category = VALID_CATEGORIES.has(raw?.category) ? raw.category : 'blush';
  const targetDate = DATE_RE.test(raw?.targetDate || '') ? raw.targetDate : '';
  const milestones = Array.isArray(raw?.milestones)
    ? raw.milestones
        .map((m, idx) => normalizeMilestone(m, `${raw?.id || fallbackId}_ms_${idx}`))
        .filter(Boolean)
    : [];
  const progressMode = raw?.progressMode === 'manual' ? 'manual' : 'milestones';
  const manualProgress = clampPct(raw?.manualProgress ?? raw?.progress ?? 0);
  const completed = Boolean(raw?.completed);
  const completedDate = completed && DATE_RE.test(raw?.completedDate || '')
    ? raw.completedDate
    : completed
    ? nowIso.slice(0, 10)
    : null;

  return {
    id: raw?.id || fallbackId,
    title: String(raw?.title ?? '').trim().slice(0, 180) || 'Untitled goal',
    description: String(raw?.description ?? '').trim().slice(0, 600),
    scope,
    category,
    targetDate,
    progressMode,
    manualProgress,
    milestones,
    completed,
    completedDate,
    createdAt: raw?.createdAt || nowIso,
    updatedAt: raw?.updatedAt || raw?.createdAt || nowIso,
  };
}

export function computeGoalProgress(goal) {
  if (!goal) return 0;
  if (goal.completed) return 100;
  const list = Array.isArray(goal.milestones) ? goal.milestones : [];
  if (goal.progressMode === 'milestones' && list.length > 0) {
    const doneCount = list.filter((m) => m.done).length;
    return Math.round((doneCount / list.length) * 100);
  }
  return clampPct(goal.manualProgress ?? 0);
}

export function getGoalDateMeta(goal, todayKey) {
  if (goal?.completed) {
    return { label: 'Completed', tone: 'done', daysRemaining: null };
  }
  if (!goal?.targetDate || !DATE_RE.test(goal.targetDate)) {
    return { label: 'No target date', tone: 'neutral', daysRemaining: null };
  }
  const daysRemaining = diffDays(goal.targetDate, todayKey);
  if (daysRemaining < 0) {
    return {
      label: `${Math.abs(daysRemaining)}d past target`,
      tone: 'overdue',
      daysRemaining,
    };
  }
  if (daysRemaining === 0) {
    return { label: 'Target is today', tone: 'today', daysRemaining: 0 };
  }
  if (daysRemaining === 1) {
    return { label: 'Due tomorrow', tone: 'soon', daysRemaining: 1 };
  }
  if (daysRemaining <= 7) {
    return { label: `${daysRemaining}d left`, tone: 'soon', daysRemaining };
  }
  return { label: `${daysRemaining}d left`, tone: 'normal', daysRemaining };
}

export function sortGoals(goals = []) {
  return [...goals].sort((a, b) => {
    if (Boolean(a.completed) !== Boolean(b.completed)) {
      return a.completed ? 1 : -1;
    }
    if (!a.completed) {
      const hasA = Boolean(a.targetDate);
      const hasB = Boolean(b.targetDate);
      if (hasA && hasB && a.targetDate !== b.targetDate) {
        return a.targetDate.localeCompare(b.targetDate);
      }
      if (hasA !== hasB) return hasA ? -1 : 1;
    }
    const ta = a.updatedAt ? Date.parse(a.updatedAt) || 0 : 0;
    const tb = b.updatedAt ? Date.parse(b.updatedAt) || 0 : 0;
    return tb - ta;
  });
}

export function filterGoals(goals = [], { scope = 'all', status = 'all' } = {}) {
  const filtered = goals.filter((g) => {
    if (scope !== 'all' && g.scope !== scope) return false;
    if (status === 'active' && g.completed) return false;
    if (status === 'completed' && !g.completed) return false;
    return true;
  });
  return sortGoals(filtered);
}

export function computeGoalsSummary(goals = [], todayKey) {
  const total = goals.length;
  const completedCount = goals.filter((g) => g.completed).length;
  const activeCount = total - completedCount;
  const avgProgress = total
    ? Math.round(goals.reduce((sum, g) => sum + computeGoalProgress(g), 0) / total)
    : 0;

  const byScope = {};
  for (const s of GOAL_SCOPES) {
    const list = goals.filter((g) => g.scope === s.id);
    const done = list.filter((g) => g.completed).length;
    const avg = list.length
      ? Math.round(list.reduce((sum, g) => sum + computeGoalProgress(g), 0) / list.length)
      : 0;
    byScope[s.id] = { total: list.length, completed: done, active: list.length - done, avgProgress: avg };
  }

  let dueSoonCount = 0;
  let nextDueGoal = null;
  for (const g of goals) {
    if (g.completed || !g.targetDate) continue;
    const days = diffDays(g.targetDate, todayKey);
    if (days >= 0 && days <= 7) dueSoonCount += 1;
    if (days >= 0 && (!nextDueGoal || g.targetDate < nextDueGoal.targetDate)) {
      nextDueGoal = g;
    }
  }

  return {
    total,
    completedCount,
    activeCount,
    avgProgress,
    byScope,
    dueSoonCount,
    nextDueGoal,
  };
}
