// Q Planner — Normalized Data Models (Tasks, Events, Habits, Daily Notes)
// Shared schema contract across LocalStorage, Firestore (Spark Plan), and future phases.

export const SCHEMA_VERSION = 2;

export const PRIORITY_LEVELS = [
  { id: 'high', label: 'High', color: '#A62E4E', bg: '#FDE9EE', border: '#F2C9D4' },
  { id: 'medium', label: 'Medium', color: '#9C7120', bg: '#FBF1DE', border: '#EED8AA' },
  { id: 'low', label: 'Low', color: '#4A7288', bg: '#DCECF5', border: '#C7DFEE' },
];

export const RECURRENCE_OPTIONS = [
  { id: 'none', label: 'No repeat' },
  { id: 'daily', label: 'Daily' },
  { id: 'weekdays', label: 'Weekdays' },
  { id: 'weekly', label: 'Weekly' },
  { id: 'monthly', label: 'Monthly' },
];

export function normalizeSubtasks(raw) {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((s) => s && typeof s.title === 'string' && s.title.trim())
    .slice(0, 30)
    .map((s, idx) => ({
      id: typeof s.id === 'string' && s.id ? s.id : `sub_${Date.now()}_${idx}`,
      title: s.title.trim().slice(0, 140),
      done: Boolean(s.done),
    }));
}

/**
 * Task model stored at users/{uid}/tasks/{taskId}
 */
export function normalizeTask(raw = {}, fallbackId = '') {
  const priorityLevel = ['high', 'medium', 'low'].includes(raw.priorityLevel)
    ? raw.priorityLevel
    : raw.priority
      ? 'high'
      : 'medium';
  const recurrence = ['none', 'daily', 'weekdays', 'weekly', 'monthly'].includes(raw.recurrence)
    ? raw.recurrence
    : 'none';
  return {
    id: typeof raw.id === 'string' && raw.id ? raw.id : fallbackId,
    title: typeof raw.title === 'string' ? raw.title.trim().slice(0, 200) : '',
    date: typeof raw.date === 'string' ? raw.date : '',
    dueDate: typeof raw.dueDate === 'string' ? raw.dueDate : (typeof raw.date === 'string' ? raw.date : ''),
    scheduledTime: typeof raw.scheduledTime === 'string' ? raw.scheduledTime : '',
    durationMin: Number(raw.durationMin) > 0 ? Math.min(720, Number(raw.durationMin)) : 30,
    priority: Boolean(raw.priority),
    priorityLevel,
    category: typeof raw.category === 'string' ? raw.category : 'blush',
    recurrence,
    subtasks: normalizeSubtasks(raw.subtasks),
    completed: Boolean(raw.completed),
    completedDate: typeof raw.completedDate === 'string' ? raw.completedDate : null,
    notes: typeof raw.notes === 'string' ? raw.notes : '',
    favorite: Boolean(raw.favorite),
    spawnedNext: Boolean(raw.spawnedNext),
    isDemo: Boolean(raw.isDemo),
    createdAt: raw.createdAt || new Date().toISOString(),
    updatedAt: raw.updatedAt || new Date().toISOString(),
  };
}

/**
 * Event model stored at users/{uid}/events/{eventId}
 */
export function normalizeEvent(raw = {}, fallbackId = '') {
  return {
    id: typeof raw.id === 'string' && raw.id ? raw.id : fallbackId,
    title: typeof raw.title === 'string' ? raw.title.trim().slice(0, 200) : '',
    date: typeof raw.date === 'string' ? raw.date : '',
    startTime: typeof raw.startTime === 'string' ? raw.startTime : '09:00',
    durationMin: Number(raw.durationMin) > 0 ? Math.min(720, Number(raw.durationMin)) : 60,
    location: typeof raw.location === 'string' ? raw.location.trim().slice(0, 160) : '',
    notes: typeof raw.notes === 'string' ? raw.notes : '',
    category: typeof raw.category === 'string' ? raw.category : 'blush',
    isDemo: Boolean(raw.isDemo),
    createdAt: raw.createdAt || new Date().toISOString(),
    updatedAt: raw.updatedAt || new Date().toISOString(),
  };
}

/**
 * Habit model stored at users/{uid}/habits/{habitId}
 */
export function normalizeHabit(raw = {}, fallbackId = '') {
  const frequency = raw.frequency === 'weekly' ? 'weekly' : 'daily';
  const targetCount = Number(raw.targetCount) > 0 ? Math.min(1000, Number(raw.targetCount)) : 1;
  const weeklyTarget = Number(raw.weeklyTarget) > 0 ? Math.min(7, Math.round(Number(raw.weeklyTarget))) : 3;
  return {
    id: typeof raw.id === 'string' && raw.id ? raw.id : fallbackId,
    title: typeof raw.title === 'string' ? raw.title.trim().slice(0, 120) : '',
    color: typeof raw.color === 'string' ? raw.color : 'blush',
    icon: typeof raw.icon === 'string' ? raw.icon : 'sparkles',
    preset: typeof raw.preset === 'string' ? raw.preset : 'custom',
    targetLabel: typeof raw.targetLabel === 'string' ? raw.targetLabel.slice(0, 40) : 'Daily',
    targetCount,
    unit: typeof raw.unit === 'string' ? raw.unit.slice(0, 20) : '',
    frequency,
    weeklyTarget,
    notes: typeof raw.notes === 'string' ? raw.notes : '',
    isDemo: Boolean(raw.isDemo),
    createdAt: raw.createdAt || new Date().toISOString(),
    updatedAt: raw.updatedAt || new Date().toISOString(),
  };
}

/**
 * Daily note, mood, water, sleep, steps & end-of-day reflection stored at users/{uid}/dailyNotes/{dateKey}
 */
export function normalizeReflection(raw) {
  if (!raw || typeof raw !== 'object') {
    return { wins: '', drained: '', grateful: '', tomorrow: '' };
  }
  return {
    wins: typeof raw.wins === 'string' ? raw.wins : '',
    drained: typeof raw.drained === 'string' ? raw.drained : '',
    grateful: typeof raw.grateful === 'string' ? raw.grateful : '',
    tomorrow: typeof raw.tomorrow === 'string' ? raw.tomorrow : '',
  };
}

export function normalizeDailyNote(dateKey, raw = {}) {
  const sleep =
    raw.sleepHours === null || raw.sleepHours === undefined || raw.sleepHours === ''
      ? null
      : Math.max(0, Math.min(24, Number(raw.sleepHours)));
  const steps =
    raw.steps === null || raw.steps === undefined || raw.steps === ''
      ? null
      : Math.max(0, Math.min(150000, Math.round(Number(raw.steps))));
  return {
    date: dateKey,
    note: typeof raw.note === 'string' ? raw.note : '',
    mood: raw.mood >= 1 && raw.mood <= 5 ? Number(raw.mood) : null,
    water: Number.isFinite(Number(raw.water)) ? Math.max(0, Math.min(30, Number(raw.water))) : 0,
    sleepHours: Number.isFinite(sleep) ? sleep : null,
    steps: Number.isFinite(steps) ? steps : null,
    reflection: normalizeReflection(raw.reflection),
    isDemo: Boolean(raw.isDemo),
    updatedAt: raw.updatedAt || new Date().toISOString(),
  };
}
