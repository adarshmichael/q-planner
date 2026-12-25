// Focus timer helpers, presets, session normalization & stats (browser + Node safe)
import { addDays, formatDayShortName } from './dateUtils.js';

export const DEFAULT_FOCUS_CONFIG = {
  focusMin: 25,
  shortBreakMin: 5,
  longBreakMin: 15,
  sessionsBeforeLong: 4,
  autoStartBreak: false,
  autoStartFocus: false,
  soundEnabled: true,
};

export const FOCUS_PRESETS = [
  { id: 'pomodoro', label: 'Classic 25 / 5', focusMin: 25, shortBreakMin: 5, longBreakMin: 15 },
  { id: 'deep', label: 'Deep 50 / 10', focusMin: 50, shortBreakMin: 10, longBreakMin: 20 },
  { id: 'sprint', label: 'Sprint 15 / 3', focusMin: 15, shortBreakMin: 3, longBreakMin: 10 },
];

export const FOCUS_MODES = [
  { id: 'focus', label: 'Focus', defaultTitle: 'Focus session' },
  { id: 'shortBreak', label: 'Short break', defaultTitle: 'Short break' },
  { id: 'longBreak', label: 'Long break', defaultTitle: 'Long break' },
];

const VALID_MODES = new Set(['focus', 'shortBreak', 'longBreak']);
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function clampInt(value, min, max, fallback) {
  const num = Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(min, Math.min(max, Math.round(num)));
}

export function normalizeFocusConfig(raw = {}) {
  return {
    focusMin: clampInt(raw.focusMin, 1, 180, DEFAULT_FOCUS_CONFIG.focusMin),
    shortBreakMin: clampInt(raw.shortBreakMin, 1, 60, DEFAULT_FOCUS_CONFIG.shortBreakMin),
    longBreakMin: clampInt(raw.longBreakMin, 1, 90, DEFAULT_FOCUS_CONFIG.longBreakMin),
    sessionsBeforeLong: clampInt(raw.sessionsBeforeLong, 2, 8, DEFAULT_FOCUS_CONFIG.sessionsBeforeLong),
    autoStartBreak: Boolean(raw.autoStartBreak),
    autoStartFocus: Boolean(raw.autoStartFocus),
    soundEnabled: raw.soundEnabled !== false,
  };
}

export function getModeDurationMin(mode, config = DEFAULT_FOCUS_CONFIG) {
  const safe = normalizeFocusConfig(config);
  if (mode === 'shortBreak') return safe.shortBreakMin;
  if (mode === 'longBreak') return safe.longBreakMin;
  return safe.focusMin;
}

export function getNextFocusMode(currentMode, completedFocusCount, sessionsBeforeLong = 4) {
  const cycle = clampInt(sessionsBeforeLong, 2, 8, 4);
  if (currentMode === 'focus') {
    return completedFocusCount > 0 && completedFocusCount % cycle === 0
      ? 'longBreak'
      : 'shortBreak';
  }
  return 'focus';
}

export function formatTimerClock(totalSeconds) {
  const safe = Math.max(0, Math.floor(Number(totalSeconds) || 0));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function formatDurationLabel(totalMinutes) {
  const safe = Math.max(0, Math.round(Number(totalMinutes) || 0));
  if (safe < 60) return `${safe}m`;
  const h = Math.floor(safe / 60);
  const m = safe % 60;
  return m === 0 ? `${h}h` : `${h}h ${m}m`;
}

export function normalizeFocusSession(raw, fallbackId) {
  const nowIso = new Date().toISOString();
  const mode = VALID_MODES.has(raw?.mode) ? raw.mode : 'focus';
  const defaultTitle = FOCUS_MODES.find((m) => m.id === mode)?.defaultTitle || 'Focus session';
  const title = String(raw?.title ?? '').trim().slice(0, 140) || defaultTitle;
  const completedAt = typeof raw?.completedAt === 'string' && raw.completedAt ? raw.completedAt : nowIso;
  const date = DATE_RE.test(raw?.date || '') ? raw.date : completedAt.slice(0, 10);

  return {
    id: String(raw?.id || fallbackId),
    title,
    mode,
    durationMin: clampInt(raw?.durationMin, 1, 240, mode === 'focus' ? 25 : 5),
    date,
    completedAt,
    taskId: typeof raw?.taskId === 'string' && raw.taskId.trim() ? raw.taskId.trim() : null,
    note: String(raw?.note ?? '').trim().slice(0, 280),
  };
}

export function sortFocusSessions(sessions = []) {
  return [...sessions].sort((a, b) => {
    const ta = a.completedAt ? Date.parse(a.completedAt) || 0 : 0;
    const tb = b.completedAt ? Date.parse(b.completedAt) || 0 : 0;
    return tb - ta;
  });
}

export function computeFocusStats(sessions = [], todayKey) {
  const focusOnly = sessions.filter((s) => s && s.mode === 'focus');
  const dayMinutes = new Map();
  let totalMinutes = 0;
  let longestSessionMin = 0;

  for (const s of focusOnly) {
    const mins = clampInt(s.durationMin, 1, 240, 0);
    totalMinutes += mins;
    if (mins > longestSessionMin) longestSessionMin = mins;
    if (DATE_RE.test(s.date || '')) {
      dayMinutes.set(s.date, (dayMinutes.get(s.date) || 0) + mins);
    }
  }

  const todayList = focusOnly.filter((s) => s.date === todayKey);
  const todayMinutes = todayList.reduce((acc, s) => acc + clampInt(s.durationMin, 1, 240, 0), 0);

  const dailySeries = [];
  let weekMinutes = 0;
  let weekSessions = 0;
  for (let offset = -6; offset <= 0; offset += 1) {
    const dk = addDays(todayKey, offset);
    const matches = focusOnly.filter((s) => s.date === dk);
    const mins = matches.reduce((acc, s) => acc + clampInt(s.durationMin, 1, 240, 0), 0);
    weekMinutes += mins;
    weekSessions += matches.length;
    dailySeries.push({
      date: dk,
      label: formatDayShortName(dk),
      minutes: mins,
      sessions: matches.length,
      isToday: dk === todayKey,
    });
  }

  // Consecutive focus days ending today (or yesterday grace if today has none yet)
  let currentStreak = 0;
  let cursor = dayMinutes.has(todayKey) ? todayKey : addDays(todayKey, -1);
  while (dayMinutes.has(cursor)) {
    currentStreak += 1;
    cursor = addDays(cursor, -1);
  }

  return {
    todayMinutes,
    todaySessions: todayList.length,
    weekMinutes,
    weekSessions,
    totalMinutes,
    totalSessions: focusOnly.length,
    avgMinutes: focusOnly.length ? Math.round(totalMinutes / focusOnly.length) : 0,
    longestSessionMin,
    currentStreak,
    dailySeries,
  };
}
