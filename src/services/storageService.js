import { normalizeDailyNote, normalizeEvent, normalizeHabit, normalizeTask } from '../utils/schemas.js';
import { normalizeLibraryItem } from '../utils/libraryCatalog.js';
import { normalizeQuitHabit } from '../utils/quitHabits.js';
import { normalizeNote } from '../utils/notesUtils.js';
import { normalizeGoal } from '../utils/goalsUtils.js';
import { normalizeFocusSession } from '../utils/focusUtils.js';
import { normalizeFinanceEntry, normalizeSavingsGoal } from '../utils/financeUtils.js';

// Local storage persistence & validated JSON import/export
const STORAGE_KEY = 'q_planner_state_v1';

export const DEFAULT_SETTINGS = {
  displayName: '',
  bannerScene: 'auto', // auto (live sky) | morning | afternoon | night | lake | lavender
  paperTheme: 'blossom', // blossom | ivory | mist
  density: 'comfortable', // comfortable | compact
  reducedMotion: false,
  weekStartsOn: 1, // 1 = Monday, 0 = Sunday
  timeFormat: '24h', // 24h | 12h
  waterGoal: 8,
  showPetals: true,
};

export const EMPTY_STATE = {
  tasks: [],
  events: [],
  habits: [],
  habitLogs: {},
  dailyNotes: {},
  plannerPages: {},
  libraryItems: [],
  quitHabits: [],
  notes: [],
  goals: [],
  focusSessions: [],
  financeEntries: [],
  savingsGoals: [],
  settings: DEFAULT_SETTINGS,
};

export function loadLocalState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return EMPTY_STATE;
    const parsed = JSON.parse(raw);
    return {
      tasks: Array.isArray(parsed.tasks) ? parsed.tasks : [],
      events: Array.isArray(parsed.events) ? parsed.events : [],
      habits: Array.isArray(parsed.habits) ? parsed.habits : [],
      habitLogs: parsed.habitLogs && typeof parsed.habitLogs === 'object' ? parsed.habitLogs : {},
      dailyNotes: parsed.dailyNotes && typeof parsed.dailyNotes === 'object' ? parsed.dailyNotes : {},
      plannerPages: parsed.plannerPages && typeof parsed.plannerPages === 'object' ? parsed.plannerPages : {},
      libraryItems: Array.isArray(parsed.libraryItems) ? parsed.libraryItems : [],
      quitHabits: Array.isArray(parsed.quitHabits) ? parsed.quitHabits : [],
      notes: Array.isArray(parsed.notes) ? parsed.notes : [],
      goals: Array.isArray(parsed.goals) ? parsed.goals : [],
      focusSessions: Array.isArray(parsed.focusSessions) ? parsed.focusSessions : [],
      financeEntries: Array.isArray(parsed.financeEntries) ? parsed.financeEntries : [],
      savingsGoals: Array.isArray(parsed.savingsGoals) ? parsed.savingsGoals : [],
      settings: { ...DEFAULT_SETTINGS, ...(parsed.settings || {}) },
    };
  } catch {
    return EMPTY_STATE;
  }
}

export function saveLocalState(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore quota errors gracefully
  }
}

export function buildExportPayload({ tasks, events, habits, habitLogs, dailyNotes, plannerPages = {}, libraryItems = [], quitHabits = [], notes = [], goals = [], focusSessions = [], financeEntries = [], savingsGoals = [], settings }) {
  return {
    app: 'Q Planner',
    schemaVersion: 8,
    exportedAt: new Date().toISOString(),
    data: {
      tasks,
      events,
      habits,
      habitLogs,
      dailyNotes,
      plannerPages,
      libraryItems,
      quitHabits,
      notes,
      goals,
      focusSessions,
      financeEntries,
      savingsGoals,
      settings,
    },
  };
}

export function downloadJsonFile(payload, filename = 'q-planner-backup.json') {
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/**
 * Validates and sanitizes an imported Q Planner JSON backup.
 * Throws a human-readable Error if invalid.
 */
export function parseAndValidateImport(jsonText) {
  let parsed;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    throw new Error('This file is not valid JSON.');
  }

  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Invalid backup structure.');
  }

  const root = parsed.data && typeof parsed.data === 'object' ? parsed.data : parsed;
  const tasks = Array.isArray(root.tasks) ? root.tasks : null;
  const events = Array.isArray(root.events) ? root.events : null;
  const habits = Array.isArray(root.habits) ? root.habits : null;
  const notes = Array.isArray(root.notes) ? root.notes : null;
  const goals = Array.isArray(root.goals) ? root.goals : null;
  const focusSessions = Array.isArray(root.focusSessions) ? root.focusSessions : null;
  const financeEntries = Array.isArray(root.financeEntries) ? root.financeEntries : null;
  const savingsGoals = Array.isArray(root.savingsGoals) ? root.savingsGoals : null;

  if (!tasks && !events && !habits && !notes && !goals && !focusSessions && !financeEntries && !savingsGoals) {
    throw new Error('No Q Planner data was found in this file.');
  }

  const cleanTasks = (tasks || [])
    .filter((t) => t && typeof t.title === 'string' && t.title.trim())
    .map((t) => normalizeTask({ ...t, updatedAt: new Date().toISOString() }, `task_${crypto.randomUUID()}`));

  const cleanEvents = (events || [])
    .filter((e) => e && typeof e.title === 'string' && e.title.trim())
    .map((e) => normalizeEvent({ ...e, updatedAt: new Date().toISOString() }, `event_${crypto.randomUUID()}`));

  const cleanHabits = (habits || [])
    .filter((h) => h && typeof h.title === 'string' && h.title.trim())
    .map((h) => normalizeHabit({ ...h, updatedAt: new Date().toISOString() }, `habit_${crypto.randomUUID()}`));

  const cleanHabitLogs = root.habitLogs && typeof root.habitLogs === 'object' ? root.habitLogs : {};
  const rawDailyNotes = root.dailyNotes && typeof root.dailyNotes === 'object' ? root.dailyNotes : {};
  const cleanDailyNotes = {};
  for (const [dk, note] of Object.entries(rawDailyNotes)) {
    if (/^\d{4}-\d{2}-\d{2}$/.test(dk) && note && typeof note === 'object') {
      cleanDailyNotes[dk] = normalizeDailyNote(dk, note);
    }
  }
  const cleanSettings =
    root.settings && typeof root.settings === 'object'
      ? { ...DEFAULT_SETTINGS, ...root.settings }
      : null;

  const cleanPlannerPages =
    root.plannerPages && typeof root.plannerPages === 'object' ? root.plannerPages : {};
  const cleanLibraryItems = Array.isArray(root.libraryItems)
    ? root.libraryItems
        .filter((i) => i && typeof i.title === 'string' && i.title.trim())
        .map((i) => normalizeLibraryItem(i, `lib_${crypto.randomUUID()}`))
    : [];
  const cleanQuitHabits = Array.isArray(root.quitHabits)
    ? root.quitHabits
        .filter((q) => q && typeof q.title === 'string' && q.title.trim())
        .map((q) => normalizeQuitHabit(q, `quit_${crypto.randomUUID()}`))
    : [];
  const cleanNotes = Array.isArray(root.notes)
    ? root.notes
        .filter((n) => n && typeof n === 'object')
        .map((n) => normalizeNote(n, `note_${crypto.randomUUID()}`))
    : [];
  const cleanGoals = Array.isArray(root.goals)
    ? root.goals
        .filter((g) => g && typeof g.title === 'string' && g.title.trim())
        .map((g) => normalizeGoal(g, `goal_${crypto.randomUUID()}`))
    : [];
  const cleanFocusSessions = Array.isArray(root.focusSessions)
    ? root.focusSessions
        .filter((s) => s && typeof s === 'object')
        .map((s) => normalizeFocusSession(s, `focus_${crypto.randomUUID()}`))
    : [];
  const cleanFinanceEntries = Array.isArray(root.financeEntries)
    ? root.financeEntries
        .filter((e) => e && Number(e.amount) > 0)
        .map((e) => normalizeFinanceEntry(e, `fin_${crypto.randomUUID()}`))
    : [];
  const cleanSavingsGoals = Array.isArray(root.savingsGoals)
    ? root.savingsGoals
        .filter((g) => g && typeof g.name === 'string' && g.name.trim())
        .map((g) => normalizeSavingsGoal(g, `sav_${crypto.randomUUID()}`))
    : [];

  return {
    tasks: cleanTasks,
    events: cleanEvents,
    habits: cleanHabits,
    habitLogs: cleanHabitLogs,
    dailyNotes: cleanDailyNotes,
    plannerPages: cleanPlannerPages,
    libraryItems: cleanLibraryItems,
    quitHabits: cleanQuitHabits,
    notes: cleanNotes,
    goals: cleanGoals,
    focusSessions: cleanFocusSessions,
    financeEntries: cleanFinanceEntries,
    savingsGoals: cleanSavingsGoals,
    settings: cleanSettings,
  };
}
