import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import {
  auth,
  isFirebaseConfigured,
  signInWithGoogle,
  signOutUser,
} from '../services/firebase';
import {
  remoteBatchWrite,
  remoteDeleteDoc,
  remotePutDoc,
  remotePutSettings,
  subscribeInviteDoc,
  subscribeUserData,
} from '../services/firestoreSync';
import {
  hasEligibleInviteAccount,
  hasOwnerAccess,
  normalizeInviteEmail,
  resolveInviteFromError,
  resolveInviteFromSnapshot,
} from '../utils/inviteUtils';
import {
  DEFAULT_SETTINGS,
  EMPTY_STATE,
  buildExportPayload,
  downloadJsonFile,
  loadLocalState,
  parseAndValidateImport,
  saveLocalState,
} from '../services/storageService';
import { buildDemoData } from '../utils/demoData';
import { getTodayKey } from '../utils/dateUtils';
import {
  HABIT_XP,
  TASK_XP,
  calculateStreaks,
  calculateXP,
  getNextRecurrenceDate,
} from '../utils/gamification';
import { normalizeHabit, normalizeTask } from '../utils/schemas';
import { normalizeLibraryItem } from '../utils/libraryCatalog';
import { normalizeQuitHabit } from '../utils/quitHabits';
import { normalizeNote } from '../utils/notesUtils';
import { normalizeGoal } from '../utils/goalsUtils';
import { normalizeFocusSession } from '../utils/focusUtils';
import { normalizeFinanceEntry, normalizeSavingsGoal } from '../utils/financeUtils';
import { useToast } from './ToastContext';

const PlannerContext = createContext(null);

function makeId(prefix) {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return `${prefix}_${crypto.randomUUID().slice(0, 10)}`;
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

export function PlannerProvider({ children }) {
  const { showToast } = useToast();
  const initialLocal = useMemo(() => loadLocalState(), []);

  const [tasks, setTasks] = useState(initialLocal.tasks);
  const [events, setEvents] = useState(initialLocal.events);
  const [habits, setHabits] = useState(initialLocal.habits);
  const [habitLogs, setHabitLogs] = useState(initialLocal.habitLogs);
  const [dailyNotes, setDailyNotes] = useState(initialLocal.dailyNotes);
  const [plannerPages, setPlannerPages] = useState(initialLocal.plannerPages || {});
  const [libraryItems, setLibraryItems] = useState(initialLocal.libraryItems || []);
  const [quitHabits, setQuitHabits] = useState(initialLocal.quitHabits || []);
  const [notes, setNotes] = useState(initialLocal.notes || []);
  const [goals, setGoals] = useState(initialLocal.goals || []);
  const [focusSessions, setFocusSessions] = useState(initialLocal.focusSessions || []);
  const [financeEntries, setFinanceEntries] = useState(initialLocal.financeEntries || []);
  const [savingsGoals, setSavingsGoals] = useState(initialLocal.savingsGoals || []);
  const [settings, setSettings] = useState(initialLocal.settings);

  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(isFirebaseConfigured);
  const [inviteStatus, setInviteStatus] = useState(
    isFirebaseConfigured ? 'checking' : 'unconfigured'
  );
  const [inviteRole, setInviteRole] = useState(null);
  const [inviteCheckKey, setInviteCheckKey] = useState(0);
  const [dataLoading, setDataLoading] = useState(false);
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [syncMeta, setSyncMeta] = useState({ pending: false, fromCache: false });
  const [syncError, setSyncError] = useState(null);

  const isOwner = hasOwnerAccess({ inviteStatus, role: inviteRole });

  const todayKey = getTodayKey();
  const userRef = useRef(null);
  userRef.current = user;
  const inviteStatusRef = useRef(inviteStatus);
  inviteStatusRef.current = inviteStatus;
  const isOwnerRef = useRef(isOwner);
  isOwnerRef.current = isOwner;
  const stateRef = useRef({ tasks, events, habits, habitLogs, dailyNotes, plannerPages, libraryItems, quitHabits, notes, goals, focusSessions, financeEntries, savingsGoals, settings });
  stateRef.current = { tasks, events, habits, habitLogs, dailyNotes, plannerPages, libraryItems, quitHabits, notes, goals, focusSessions, financeEntries, savingsGoals, settings };

  // Apply appearance tokens to <html>
  useEffect(() => {
    const html = document.documentElement;
    html.setAttribute('data-paper', settings.paperTheme || 'blossom');
    html.setAttribute('data-density', settings.density || 'comfortable');
    html.setAttribute('data-motion', settings.reducedMotion ? 'reduced' : 'normal');
  }, [settings.paperTheme, settings.density, settings.reducedMotion]);

  // Listen to browser online / offline events
  useEffect(() => {
    const onOnline = () => {
      setIsOnline(true);
      if (userRef.current) {
        showToast('Back online — syncing changes');
      }
    };
    const onOffline = () => {
      setIsOnline(false);
      showToast('You are offline — changes save locally');
    };
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, [showToast]);

  // Mirror state to localStorage when in local mode (not signed into cloud)
  useEffect(() => {
    if (!user) {
      saveLocalState({ tasks, events, habits, habitLogs, dailyNotes, plannerPages, libraryItems, quitHabits, notes, goals, focusSessions, financeEntries, savingsGoals, settings });
    }
  }, [user, tasks, events, habits, habitLogs, dailyNotes, plannerPages, libraryItems, quitHabits, notes, goals, focusSessions, financeEntries, savingsGoals, settings]);

  // Firebase Auth listener
  useEffect(() => {
    if (!isFirebaseConfigured || !auth) {
      setAuthLoading(false);
      setInviteStatus('unconfigured');
      setInviteRole(null);
      return undefined;
    }
    const unsub = onAuthStateChanged(
      auth,
      (fbUser) => {
        setUser(fbUser || null);
        setAuthLoading(false);
        if (!fbUser) {
          setInviteStatus('signed_out');
          setInviteRole(null);
          const local = loadLocalState();
          setTasks(local.tasks);
          setEvents(local.events);
          setHabits(local.habits);
          setHabitLogs(local.habitLogs);
          setDailyNotes(local.dailyNotes);
          setPlannerPages(local.plannerPages || {});
          setLibraryItems(local.libraryItems || []);
          setQuitHabits(local.quitHabits || []);
          setNotes(local.notes || []);
          setGoals(local.goals || []);
          setFocusSessions(local.focusSessions || []);
          setFinanceEntries(local.financeEntries || []);
          setSavingsGoals(local.savingsGoals || []);
          setSettings(local.settings);
          setSyncError(null);
        } else {
          setInviteStatus('checking');
          setInviteRole(null);
        }
      },
      (err) => {
        setSyncError(err?.message || 'Authentication error');
        setInviteStatus('signed_out');
        setInviteRole(null);
        setAuthLoading(false);
      }
    );
    return unsub;
  }, []);

  // Real-time invite check against /allowedUsers/{lowercase-email} (cache-aware for offline invited users)
  useEffect(() => {
    if (!isFirebaseConfigured) {
      setInviteStatus('unconfigured');
      setInviteRole(null);
      return undefined;
    }
    if (authLoading) return undefined;
    if (!user) {
      setInviteStatus('signed_out');
      setInviteRole(null);
      return undefined;
    }
    if (!hasEligibleInviteAccount(user)) {
      setInviteStatus('denied');
      setInviteRole(null);
      return undefined;
    }

    const email = normalizeInviteEmail(user.email);
    setInviteStatus('checking');
    setInviteRole(null);
    let serverAnswered = false;
    let offlineFallbackTimer = null;

    const clearFallback = () => {
      if (offlineFallbackTimer) {
        clearTimeout(offlineFallbackTimer);
        offlineFallbackTimer = null;
      }
    };

    const unsub = subscribeInviteDoc(email, {
      onSnapshot: ({ exists, fromCache, role }) => {
        if (!fromCache) {
          serverAnswered = true;
          clearFallback();
        }
        const next = resolveInviteFromSnapshot({
          exists,
          fromCache,
          isOnline: typeof navigator !== 'undefined' ? navigator.onLine : true,
        });
        if (next === 'allowed') {
          clearFallback();
          setInviteRole(role ?? null);
          setInviteStatus('allowed');
          setSyncError(null);
        } else if (next === 'denied') {
          clearFallback();
          setInviteRole(null);
          setInviteStatus('denied');
        } else if (next === 'offline_unverified') {
          clearFallback();
          if (inviteStatusRef.current !== 'allowed') {
            setInviteRole(null);
            setInviteStatus('offline_unverified');
          }
        } else if (!offlineFallbackTimer) {
          // Online cache miss: give server a few seconds before showing offline_unverified
          offlineFallbackTimer = setTimeout(() => {
            if (!serverAnswered && inviteStatusRef.current !== 'allowed') {
              setInviteRole(null);
              setInviteStatus('offline_unverified');
            }
          }, 5000);
        }
      },
      onError: (err) => {
        clearFallback();
        const next = resolveInviteFromError({
          errorCode: err?.code,
          previousStatus: inviteStatusRef.current,
        });
        if (next !== 'allowed') setInviteRole(null);
        setInviteStatus(next);
      },
    });

    return () => {
      clearFallback();
      unsub();
    };
  }, [user, authLoading, inviteCheckKey]);

  const recheckInvite = useCallback(() => {
    setInviteCheckKey((k) => k + 1);
  }, []);

  // Firestore real-time subscription when signed in AND invite is verified
  useEffect(() => {
    if (!isFirebaseConfigured || !user?.uid || inviteStatus !== 'allowed') {
      setDataLoading(false);
      return undefined;
    }
    setDataLoading(true);
    setSyncError(null);
    let settled = false;
    const markSettled = () => {
      if (!settled) {
        settled = true;
        setDataLoading(false);
      }
    };

    const unsub = subscribeUserData(user.uid, {
      onTasks: (list) => {
        setTasks(list);
        markSettled();
      },
      onEvents: (list) => {
        setEvents(list);
        markSettled();
      },
      onHabits: (list) => {
        setHabits(list);
        markSettled();
      },
      onHabitLogs: (map) => {
        setHabitLogs(map);
        markSettled();
      },
      onDailyNotes: (map) => {
        setDailyNotes(map);
        markSettled();
      },
      onPlannerPages: (map) => {
        setPlannerPages(map);
        markSettled();
      },
      onLibraryItems: (list) => {
        setLibraryItems(list);
        markSettled();
      },
      onQuitHabits: (list) => {
        setQuitHabits(list);
        markSettled();
      },
      onNotes: (list) => {
        setNotes(list.map((n) => normalizeNote(n, n.id)));
        markSettled();
      },
      onGoals: (list) => {
        setGoals(list.map((g) => normalizeGoal(g, g.id)));
        markSettled();
      },
      onFocusSessions: (list) => {
        setFocusSessions(list.map((s) => normalizeFocusSession(s, s.id)));
        markSettled();
      },
      onFinanceEntries: (list) => {
        setFinanceEntries(list.filter((e) => Number(e.amount) > 0).map((e) => normalizeFinanceEntry(e, e.id)));
        markSettled();
      },
      onSavingsGoals: (list) => {
        setSavingsGoals(list.map((g) => normalizeSavingsGoal(g, g.id)));
        markSettled();
      },
      onSettings: (remote) => {
        setSettings((prev) => ({ ...prev, ...remote }));
        markSettled();
      },
      onSyncMeta: (meta) => setSyncMeta(meta),
      onError: (err) => {
        setSyncError(err?.message || 'Could not sync with Firestore.');
        setDataLoading(false);
      },
    });

    const fallbackTimer = setTimeout(markSettled, 2500);
    return () => {
      clearTimeout(fallbackTimer);
      unsub();
    };
  }, [user?.uid, inviteStatus]);

  // Derived sync status label
  const syncStatus = useMemo(() => {
    if (!isFirebaseConfigured) return { state: 'offline', label: 'Setup needed', detail: 'Firebase not configured' };
    if (inviteStatus === 'denied') return { state: 'offline', label: 'Invite only', detail: 'Account not invited' };
    if (syncError) return { state: 'error', label: 'Sync error', detail: syncError };
    if (!user) return { state: 'offline', label: 'Not signed in', detail: 'Sign in for cloud sync' };
    if (!isOnline) return { state: 'offline', label: 'Offline', detail: 'Changes queued locally' };
    if (syncMeta.pending) return { state: 'syncing', label: 'Syncing...', detail: 'Saving to cloud' };
    if (syncMeta.fromCache) return { state: 'syncing', label: 'Cached', detail: 'Refreshing from cloud' };
    return { state: 'synced', label: 'Synced', detail: 'Up to date across devices' };
  }, [syncError, user, inviteStatus, isOnline, syncMeta.pending, syncMeta.fromCache]);

  const handleRemoteWrite = useCallback(
    async (fn) => {
      if (!userRef.current?.uid || !isFirebaseConfigured || inviteStatusRef.current !== 'allowed') return;
      try {
        await fn(userRef.current.uid);
        setSyncError(null);
      } catch (err) {
        setSyncError(err?.message || 'Write failed');
        showToast('Sync error — change saved locally', { tone: 'error' });
      }
    },
    [showToast]
  );

  // Auth actions
  const signIn = useCallback(async () => {
    try {
      await signInWithGoogle();
    } catch (err) {
      if (err?.code === 'auth/popup-closed-by-user') return;
      showToast(err?.message || 'Google sign-in failed', { tone: 'error' });
    }
  }, [showToast]);

  const signOut = useCallback(async () => {
    try {
      await signOutUser();
      showToast('Signed out');
    } catch (err) {
      showToast(err?.message || 'Could not sign out', { tone: 'error' });
    }
  }, [showToast]);

  // Settings
  const updateSettings = useCallback(
    (patch) => {
      const next = { ...stateRef.current.settings, ...patch, updatedAt: new Date().toISOString() };
      stateRef.current.settings = next;
      setSettings(next);
      handleRemoteWrite((uid) => remotePutSettings(uid, next));
    },
    [handleRemoteWrite]
  );

  // Tasks CRUD + XP Undo + Recurrence auto-spawn
  const addTask = useCallback(
    (input) => {
      const nowIso = new Date().toISOString();
      const task = normalizeTask(
        {
          id: makeId('task'),
          title: input.title,
          date: input.date ?? todayKey,
          dueDate: input.dueDate ?? input.date ?? todayKey,
          scheduledTime: input.scheduledTime || '',
          durationMin: input.durationMin,
          priority: Boolean(input.priority),
          priorityLevel: input.priorityLevel || (input.priority ? 'high' : 'medium'),
          category: input.category || 'blush',
          recurrence: input.recurrence || 'none',
          subtasks: input.subtasks || [],
          completed: false,
          completedDate: null,
          notes: input.notes || '',
          spawnedNext: false,
          isDemo: false,
          createdAt: nowIso,
          updatedAt: nowIso,
        },
        makeId('task')
      );
      stateRef.current.tasks = [task, ...stateRef.current.tasks];
      setTasks((prev) => [task, ...prev]);
      handleRemoteWrite((uid) => remotePutDoc(uid, 'tasks', task.id, task));
      return task;
    },
    [todayKey, handleRemoteWrite]
  );

  const updateTask = useCallback(
    (id, patch) => {
      const target = stateRef.current.tasks.find((t) => t.id === id);
      if (!target) return;
      const updatedDoc = { ...target, ...patch, updatedAt: new Date().toISOString() };
      stateRef.current.tasks = stateRef.current.tasks.map((t) => (t.id === id ? updatedDoc : t));
      setTasks((prev) => prev.map((t) => (t.id === id ? updatedDoc : t)));
      handleRemoteWrite((uid) => remotePutDoc(uid, 'tasks', id, updatedDoc));
    },
    [handleRemoteWrite]
  );

  const toggleTaskComplete = useCallback(
    (id, dateKey = todayKey, options = {}) => {
      const target = stateRef.current.tasks.find((t) => t.id === id);
      if (!target) return;
      const nextCompleted = !target.completed;
      const completedDate = nextCompleted ? (dateKey || target.date || todayKey) : null;

      let spawnedTask = null;
      const shouldSpawn =
        nextCompleted &&
        target.recurrence &&
        target.recurrence !== 'none' &&
        !target.spawnedNext;

      if (shouldSpawn) {
        const nextDate = getNextRecurrenceDate(target.date || todayKey, target.recurrence);
        if (nextDate) {
          const nowIso = new Date().toISOString();
          spawnedTask = normalizeTask({
            ...target,
            id: makeId('task'),
            date: nextDate,
            dueDate: target.dueDate ? getNextRecurrenceDate(target.dueDate, target.recurrence) || nextDate : nextDate,
            completed: false,
            completedDate: null,
            spawnedNext: false,
            subtasks: (target.subtasks || []).map((s) => ({ ...s, done: false })),
            isDemo: false,
            createdAt: nowIso,
            updatedAt: nowIso,
          });
        }
      }

      const updatedDoc = {
        ...target,
        completed: nextCompleted,
        completedDate,
        spawnedNext: target.spawnedNext || Boolean(spawnedTask),
        updatedAt: new Date().toISOString(),
      };

      const nextList = stateRef.current.tasks.map((t) => (t.id === id ? updatedDoc : t));
      if (spawnedTask) nextList.unshift(spawnedTask);
      stateRef.current.tasks = nextList;
      setTasks(nextList);

      handleRemoteWrite((uid) => remotePutDoc(uid, 'tasks', id, updatedDoc));
      if (spawnedTask) {
        handleRemoteWrite((uid) => remotePutDoc(uid, 'tasks', spawnedTask.id, spawnedTask));
      }

      if (!options.silent) {
        const msg = nextCompleted
          ? spawnedTask
            ? `Task done · +${TASK_XP} XP · Next scheduled`
            : `Task done · +${TASK_XP} XP`
          : `Undone · −${TASK_XP} XP`;
        showToast(msg, {
          tone: nextCompleted ? 'success' : 'default',
          actionLabel: 'Undo',
          onAction: () => {
            const reverted = {
              ...updatedDoc,
              completed: !nextCompleted,
              completedDate: !nextCompleted ? (target.completedDate || target.date || todayKey) : null,
              spawnedNext: target.spawnedNext || false,
              updatedAt: new Date().toISOString(),
            };
            const list = stateRef.current.tasks
              .filter((t) => !(spawnedTask && t.id === spawnedTask.id))
              .map((t) => (t.id === id ? reverted : t));
            stateRef.current.tasks = list;
            setTasks(list);
            handleRemoteWrite((uid) => remotePutDoc(uid, 'tasks', id, reverted));
            if (spawnedTask) {
              handleRemoteWrite((uid) => remoteDeleteDoc(uid, 'tasks', spawnedTask.id));
            }
          },
        });
      }
    },
    [todayKey, handleRemoteWrite, showToast]
  );

  const deleteTask = useCallback(
    (id) => {
      const removed = stateRef.current.tasks.find((t) => t.id === id);
      setTasks((prev) => prev.filter((t) => t.id !== id));
      handleRemoteWrite((uid) => remoteDeleteDoc(uid, 'tasks', id));
      if (removed) {
        showToast('Task deleted', {
          actionLabel: 'Undo',
          onAction: () => {
            setTasks((prev) => [removed, ...prev]);
            handleRemoteWrite((uid) => remotePutDoc(uid, 'tasks', removed.id, removed));
          },
        });
      }
    },
    [handleRemoteWrite, showToast]
  );

  // Events CRUD
  const addEvent = useCallback(
    (input) => {
      const nowIso = new Date().toISOString();
      const ev = {
        id: makeId('event'),
        title: input.title.trim(),
        date: input.date || todayKey,
        startTime: input.startTime || '09:00',
        durationMin: Number(input.durationMin) > 0 ? Number(input.durationMin) : 60,
        location: (input.location || '').trim(),
        notes: (input.notes || '').trim(),
        category: input.category || 'blush',
        isDemo: false,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      setEvents((prev) => [...prev, ev]);
      handleRemoteWrite((uid) => remotePutDoc(uid, 'events', ev.id, ev));
      return ev;
    },
    [todayKey, handleRemoteWrite]
  );

  const updateEvent = useCallback(
    (id, patch) => {
      const target = stateRef.current.events.find((e) => e.id === id);
      if (!target) return;
      const updatedDoc = { ...target, ...patch, updatedAt: new Date().toISOString() };
      setEvents((prev) => prev.map((e) => (e.id === id ? updatedDoc : e)));
      handleRemoteWrite((uid) => remotePutDoc(uid, 'events', id, updatedDoc));
    },
    [handleRemoteWrite]
  );

  const deleteEvent = useCallback(
    (id) => {
      const removed = stateRef.current.events.find((e) => e.id === id);
      setEvents((prev) => prev.filter((e) => e.id !== id));
      handleRemoteWrite((uid) => remoteDeleteDoc(uid, 'events', id));
      if (removed) {
        showToast('Event deleted', {
          actionLabel: 'Undo',
          onAction: () => {
            setEvents((prev) => [...prev, removed]);
            handleRemoteWrite((uid) => remotePutDoc(uid, 'events', removed.id, removed));
          },
        });
      }
    },
    [handleRemoteWrite, showToast]
  );

  // Habits CRUD + Completion Log + Measurable Progress
  const addHabit = useCallback(
    (input) => {
      const nowIso = new Date().toISOString();
      const id = makeId('habit');
      const habit = normalizeHabit(
        {
          ...input,
          id,
          isDemo: false,
          createdAt: nowIso,
          updatedAt: nowIso,
        },
        id
      );
      stateRef.current.habits = [...stateRef.current.habits, habit];
      setHabits((prev) => [...prev, habit]);
      handleRemoteWrite((uid) => remotePutDoc(uid, 'habits', habit.id, habit));
      return habit;
    },
    [handleRemoteWrite]
  );

  const updateHabit = useCallback(
    (id, patch) => {
      const target = stateRef.current.habits.find((h) => h.id === id);
      if (!target) return;
      const updatedDoc = normalizeHabit({ ...target, ...patch, updatedAt: new Date().toISOString() }, id);
      stateRef.current.habits = stateRef.current.habits.map((h) => (h.id === id ? updatedDoc : h));
      setHabits((prev) => prev.map((h) => (h.id === id ? updatedDoc : h)));
      handleRemoteWrite((uid) => remotePutDoc(uid, 'habits', id, updatedDoc));
    },
    [handleRemoteWrite]
  );

  const deleteHabit = useCallback(
    (id) => {
      const removed = stateRef.current.habits.find((h) => h.id === id);
      setHabits((prev) => prev.filter((h) => h.id !== id));
      handleRemoteWrite((uid) => remoteDeleteDoc(uid, 'habits', id));
      if (removed) {
        showToast('Habit deleted', {
          actionLabel: 'Undo',
          onAction: () => {
            setHabits((prev) => [...prev, removed]);
            handleRemoteWrite((uid) => remotePutDoc(uid, 'habits', removed.id, removed));
          },
        });
      }
    },
    [handleRemoteWrite, showToast]
  );

  const toggleHabitCompletion = useCallback(
    (habitId, dateKey = todayKey, options = {}) => {
      const existingLog = stateRef.current.habitLogs[dateKey] || { date: dateKey, entries: {} };
      const currentlyDone = Boolean(existingLog.entries?.[habitId]?.done);
      const nextDone = !currentlyDone;
      const nowIso = new Date().toISOString();

      const nextEntries = { ...(existingLog.entries || {}) };
      const prevEntry = existingLog.entries?.[habitId];
      if (nextDone) {
        const habit = stateRef.current.habits.find((h) => h.id === habitId);
        nextEntries[habitId] = {
          done: true,
          value: habit?.targetCount || 1,
          completedAt: nowIso,
        };
      } else {
        delete nextEntries[habitId];
      }

      const updatedLog = { date: dateKey, entries: nextEntries, updatedAt: nowIso };
      stateRef.current.habitLogs = { ...stateRef.current.habitLogs, [dateKey]: updatedLog };
      setHabitLogs((prev) => ({ ...prev, [dateKey]: updatedLog }));
      handleRemoteWrite((uid) => remotePutDoc(uid, 'habitLogs', dateKey, updatedLog));

      if (!options.silent) {
        showToast(
          nextDone ? `Habit kept · +${HABIT_XP} XP` : `Undone · −${HABIT_XP} XP`,
          {
            tone: nextDone ? 'success' : 'default',
            actionLabel: 'Undo',
            onAction: () => {
              const latestLog = stateRef.current.habitLogs[dateKey] || { date: dateKey, entries: {} };
              const revertedEntries = { ...(latestLog.entries || {}) };
              if (currentlyDone && prevEntry) {
                revertedEntries[habitId] = prevEntry;
              } else {
                delete revertedEntries[habitId];
              }
              const revertedLog = { date: dateKey, entries: revertedEntries, updatedAt: new Date().toISOString() };
              stateRef.current.habitLogs = { ...stateRef.current.habitLogs, [dateKey]: revertedLog };
              setHabitLogs((prev) => ({ ...prev, [dateKey]: revertedLog }));
              handleRemoteWrite((uid) => remotePutDoc(uid, 'habitLogs', dateKey, revertedLog));
            },
          }
        );
      }
    },
    [todayKey, handleRemoteWrite, showToast]
  );

  // Daily note / mood / water / sleep / steps / reflection tracker
  const updateDailyNote = useCallback(
    (dateKey, patch) => {
      const current = stateRef.current.dailyNotes[dateKey] || { date: dateKey, note: '', mood: null, water: 0 };
      const updated = { ...current, ...patch, date: dateKey, updatedAt: new Date().toISOString() };
      stateRef.current.dailyNotes = { ...stateRef.current.dailyNotes, [dateKey]: updated };
      setDailyNotes((prev) => ({ ...prev, [dateKey]: updated }));
      handleRemoteWrite((uid) => remotePutDoc(uid, 'dailyNotes', dateKey, updated));
    },
    [handleRemoteWrite]
  );

  // Measurable habit progress updater (auto-marks done & XP when reaching targetCount)
  const setHabitProgress = useCallback(
    (habitId, nextValue, dateKey = todayKey, options = {}) => {
      const habit = stateRef.current.habits.find((h) => h.id === habitId);
      if (!habit) return;
      const goal = Math.max(1, Number(habit.targetCount) || 1);
      const safeVal = Math.max(0, Math.min(goal * 3, Number(nextValue) || 0));
      const existingLog = stateRef.current.habitLogs[dateKey] || { date: dateKey, entries: {} };
      const prevEntry = existingLog.entries?.[habitId];
      const wasDone = Boolean(prevEntry?.done);
      const nowDone = safeVal >= goal;
      const nowIso = new Date().toISOString();

      const nextEntries = { ...(existingLog.entries || {}) };
      if (safeVal === 0 && !nowDone) {
        delete nextEntries[habitId];
      } else {
        nextEntries[habitId] = {
          done: nowDone,
          value: safeVal,
          completedAt: nowDone ? (prevEntry?.completedAt || nowIso) : null,
        };
      }

      const updatedLog = { date: dateKey, entries: nextEntries, updatedAt: nowIso };
      stateRef.current.habitLogs = { ...stateRef.current.habitLogs, [dateKey]: updatedLog };
      setHabitLogs((prev) => ({ ...prev, [dateKey]: updatedLog }));
      handleRemoteWrite((uid) => remotePutDoc(uid, 'habitLogs', dateKey, updatedLog));

      // Keep dailyNotes.water synced if this is a water habit
      if ((habit.preset === 'water' || habit.icon === 'droplet') && !options.skipWaterSync) {
        updateDailyNote(dateKey, { water: safeVal });
      }

      if (!options.silent && !wasDone && nowDone) {
        showToast(`${habit.title} goal kept · +${HABIT_XP} XP`, { tone: 'success' });
      } else if (!options.silent && wasDone && !nowDone) {
        showToast(`Progress updated · −${HABIT_XP} XP`);
      }
    },
    [todayKey, handleRemoteWrite, updateDailyNote, showToast]
  );

  // Bidirectional water glass action (syncs dailyNotes.water + water habit if present)
  const pourWater = useCallback(
    (dateKey = todayKey, delta = 1) => {
      const current = Number(stateRef.current.dailyNotes[dateKey]?.water) || 0;
      const waterHabit = stateRef.current.habits.find((h) => h.preset === 'water' || h.icon === 'droplet');
      const goal = waterHabit ? Math.max(1, Number(waterHabit.targetCount) || 8) : Math.max(1, Number(stateRef.current.settings.waterGoal) || 8);
      const next = Math.max(0, Math.min(20, current + delta));
      if (next === current) return;

      updateDailyNote(dateKey, { water: next });

      if (waterHabit) {
        setHabitProgress(waterHabit.id, next, dateKey, { skipWaterSync: true, silent: true });
        if (current < goal && next >= goal) {
          showToast(`Water goal reached · +${HABIT_XP} XP`, { tone: 'success' });
        } else if (current >= goal && next < goal) {
          showToast(`Glass removed · −${HABIT_XP} XP`);
        } else if (delta > 0) {
          showToast(`Water logged (${next}/${goal})`);
        }
      } else if (delta > 0) {
        showToast(`Water logged (${next}/${goal})`);
      }
    },
    [todayKey, updateDailyNote, setHabitProgress, showToast]
  );

  // Demo Data management (idempotent & cleanly separated from user items)
  const hasDemoData = useMemo(
    () =>
      tasks.some((t) => t.isDemo) ||
      events.some((e) => e.isDemo) ||
      habits.some((h) => h.isDemo),
    [tasks, events, habits]
  );

  const loadDemoData = useCallback(() => {
    if (!isOwnerRef.current) return;
    const demo = buildDemoData(todayKey);
    const mergeById = (existing, incoming) => {
      const map = new Map(existing.map((i) => [i.id, i]));
      incoming.forEach((i) => map.set(i.id, i));
      return Array.from(map.values());
    };

    const nextTasks = mergeById(tasks, demo.tasks);
    const nextEvents = mergeById(events, demo.events);
    const nextHabits = mergeById(habits, demo.habits);

    const nextLogs = { ...habitLogs };
    for (const [dk, log] of Object.entries(demo.habitLogs)) {
      nextLogs[dk] = {
        date: dk,
        entries: { ...(nextLogs[dk]?.entries || {}), ...log.entries },
        updatedAt: log.updatedAt,
      };
    }

    const nextNotes = { ...dailyNotes };
    for (const [dk, note] of Object.entries(demo.dailyNotes)) {
      if (!nextNotes[dk]?.note) nextNotes[dk] = note;
    }

    setTasks(nextTasks);
    setEvents(nextEvents);
    setHabits(nextHabits);
    setHabitLogs(nextLogs);
    setDailyNotes(nextNotes);

    const ops = [
      ...demo.tasks.map((d) => ({ type: 'set', col: 'tasks', id: d.id, data: d })),
      ...demo.events.map((d) => ({ type: 'set', col: 'events', id: d.id, data: d })),
      ...demo.habits.map((d) => ({ type: 'set', col: 'habits', id: d.id, data: d })),
      ...Object.entries(nextLogs)
        .filter(([dk]) => demo.habitLogs[dk])
        .map(([dk, data]) => ({ type: 'set', col: 'habitLogs', id: dk, data })),
      ...Object.entries(demo.dailyNotes).map(([dk, data]) => ({
        type: 'set',
        col: 'dailyNotes',
        id: dk,
        data: nextNotes[dk],
      })),
    ];
    handleRemoteWrite((uid) => remoteBatchWrite(uid, ops));
    showToast('Demo data loaded', { tone: 'success' });
  }, [todayKey, tasks, events, habits, habitLogs, dailyNotes, handleRemoteWrite, showToast]);

  const resetDemoData = useCallback(() => {
    if (!isOwnerRef.current) return;
    const demoTaskIds = tasks.filter((t) => t.isDemo).map((t) => t.id);
    const demoEventIds = events.filter((e) => e.isDemo).map((e) => e.id);
    const demoHabitIds = habits.filter((h) => h.isDemo).map((h) => h.id);
    const demoHabitIdSet = new Set(demoHabitIds);

    const nextTasks = tasks.filter((t) => !t.isDemo);
    const nextEvents = events.filter((e) => !e.isDemo);
    const nextHabits = habits.filter((h) => !h.isDemo);

    const nextLogs = {};
    const ops = [
      ...demoTaskIds.map((id) => ({ type: 'delete', col: 'tasks', id })),
      ...demoEventIds.map((id) => ({ type: 'delete', col: 'events', id })),
      ...demoHabitIds.map((id) => ({ type: 'delete', col: 'habits', id })),
    ];

    for (const [dk, log] of Object.entries(habitLogs)) {
      const kept = {};
      let removedAny = false;
      for (const [hid, entry] of Object.entries(log?.entries || {})) {
        if (entry?.isDemo || demoHabitIdSet.has(hid)) {
          removedAny = true;
        } else {
          kept[hid] = entry;
        }
      }
      if (Object.keys(kept).length > 0) {
        nextLogs[dk] = { ...log, entries: kept };
        if (removedAny) ops.push({ type: 'set', col: 'habitLogs', id: dk, data: nextLogs[dk] });
      } else if (removedAny) {
        ops.push({ type: 'delete', col: 'habitLogs', id: dk });
      } else {
        nextLogs[dk] = log;
      }
    }

    const nextNotes = {};
    for (const [dk, note] of Object.entries(dailyNotes)) {
      if (note?.isDemo) {
        ops.push({ type: 'delete', col: 'dailyNotes', id: dk });
      } else {
        nextNotes[dk] = note;
      }
    }

    setTasks(nextTasks);
    setEvents(nextEvents);
    setHabits(nextHabits);
    setHabitLogs(nextLogs);
    setDailyNotes(nextNotes);

    handleRemoteWrite((uid) => remoteBatchWrite(uid, ops));
    showToast('Demo data removed');
  }, [tasks, events, habits, habitLogs, dailyNotes, handleRemoteWrite, showToast]);

  const clearAllData = useCallback(() => {
    const ops = [
      ...tasks.map((t) => ({ type: 'delete', col: 'tasks', id: t.id })),
      ...events.map((e) => ({ type: 'delete', col: 'events', id: e.id })),
      ...habits.map((h) => ({ type: 'delete', col: 'habits', id: h.id })),
      ...Object.keys(habitLogs).map((dk) => ({ type: 'delete', col: 'habitLogs', id: dk })),
      ...Object.keys(dailyNotes).map((dk) => ({ type: 'delete', col: 'dailyNotes', id: dk })),
    ];
    setTasks([]);
    setEvents([]);
    setHabits([]);
    setHabitLogs({});
    setDailyNotes({});
    handleRemoteWrite((uid) => remoteBatchWrite(uid, ops));
    showToast('All planner data cleared');
  }, [tasks, events, habits, habitLogs, dailyNotes, handleRemoteWrite, showToast]);

  // Yearly Planner pages (users/{uid}/plannerPages/{pageId})
  const savePlannerPage = useCallback(
    (pageId, payload) => {
      const nowIso = new Date().toISOString();
      const existing = stateRef.current.plannerPages[pageId] || {};
      const title = String(payload.title || existing.title || 'Untitled page').trim().slice(0, 160);
      const record = {
        ...existing,
        ...payload,
        id: pageId,
        title,
        createdAt: existing.createdAt || nowIso,
        updatedAt: nowIso,
      };
      stateRef.current.plannerPages = { ...stateRef.current.plannerPages, [pageId]: record };
      setPlannerPages((prev) => ({ ...prev, [pageId]: record }));
      handleRemoteWrite((uid) => remotePutDoc(uid, 'plannerPages', pageId, record));
      return record;
    },
    [handleRemoteWrite]
  );

  const deletePlannerPage = useCallback(
    (pageId) => {
      const removed = stateRef.current.plannerPages[pageId];
      if (!removed) return;
      const nextMap = { ...stateRef.current.plannerPages };
      delete nextMap[pageId];
      stateRef.current.plannerPages = nextMap;
      setPlannerPages(nextMap);
      handleRemoteWrite((uid) => remoteDeleteDoc(uid, 'plannerPages', pageId));
      showToast('Page deleted', {
        actionLabel: 'Undo',
        onAction: () => {
          stateRef.current.plannerPages = { ...stateRef.current.plannerPages, [pageId]: removed };
          setPlannerPages((prev) => ({ ...prev, [pageId]: removed }));
          handleRemoteWrite((uid) => remotePutDoc(uid, 'plannerPages', pageId, removed));
        },
      });
    },
    [handleRemoteWrite, showToast]
  );

  // Library CRUD (users/{uid}/libraryItems/{itemId})
  const addLibraryItem = useCallback(
    (input) => {
      const nowIso = new Date().toISOString();
      const id = makeId('lib');
      const isFinished = input.status === 'finished';
      const initialPages = input.kind === 'book' && Number(input.currentCount) > 0
        ? { [todayKey]: Number(input.currentCount) }
        : {};
      const item = normalizeLibraryItem(
        {
          ...input,
          id,
          finishedDate: isFinished ? todayKey : null,
          pageLogs: initialPages,
          isDemo: false,
          createdAt: nowIso,
          updatedAt: nowIso,
        },
        id
      );
      stateRef.current.libraryItems = [item, ...stateRef.current.libraryItems];
      setLibraryItems((prev) => [item, ...prev]);
      handleRemoteWrite((uid) => remotePutDoc(uid, 'libraryItems', item.id, item));
      return item;
    },
    [todayKey, handleRemoteWrite]
  );

  const updateLibraryItem = useCallback(
    (id, patch) => {
      const target = stateRef.current.libraryItems.find((i) => i.id === id);
      if (!target) return;
      const updated = normalizeLibraryItem({ ...target, ...patch, updatedAt: new Date().toISOString() }, id);
      stateRef.current.libraryItems = stateRef.current.libraryItems.map((i) => (i.id === id ? updated : i));
      setLibraryItems((prev) => prev.map((i) => (i.id === id ? updated : i)));
      handleRemoteWrite((uid) => remotePutDoc(uid, 'libraryItems', id, updated));
    },
    [handleRemoteWrite]
  );

  const logLibraryProgress = useCallback(
    (id, nextCount, extraPatch = {}) => {
      const target = stateRef.current.libraryItems.find((i) => i.id === id);
      if (!target) return;
      const total = Number(extraPatch.totalCount ?? target.totalCount) || 0;
      const clampedNext = Math.max(0, Math.min(total > 0 ? total : 99999, Math.round(Number(nextCount) || 0)));
      const delta = clampedNext - (Number(target.currentCount) || 0);
      const nextLogs = { ...(target.pageLogs || {}) };
      if (target.kind === 'book' && delta > 0) {
        nextLogs[todayKey] = (Number(nextLogs[todayKey]) || 0) + delta;
      }
      const autoFinished = total > 0 && clampedNext >= total;
      const nextStatus = autoFinished ? 'finished' : (extraPatch.status || target.status);
      const finishedDate = nextStatus === 'finished' ? (target.finishedDate || todayKey) : null;

      updateLibraryItem(id, {
        ...extraPatch,
        currentCount: clampedNext,
        status: nextStatus,
        finishedDate,
        pageLogs: nextLogs,
      });
    },
    [todayKey, updateLibraryItem]
  );

  const deleteLibraryItem = useCallback(
    (id) => {
      const removed = stateRef.current.libraryItems.find((i) => i.id === id);
      if (!removed) return;
      stateRef.current.libraryItems = stateRef.current.libraryItems.filter((i) => i.id !== id);
      setLibraryItems((prev) => prev.filter((i) => i.id !== id));
      handleRemoteWrite((uid) => remoteDeleteDoc(uid, 'libraryItems', id));
      showToast('Removed from library', {
        actionLabel: 'Undo',
        onAction: () => {
          stateRef.current.libraryItems = [removed, ...stateRef.current.libraryItems];
          setLibraryItems((prev) => [removed, ...prev]);
          handleRemoteWrite((uid) => remotePutDoc(uid, 'libraryItems', removed.id, removed));
        },
      });
    },
    [handleRemoteWrite, showToast]
  );

  // Quit Habits CRUD (users/{uid}/quitHabits/{quitId}) — strictly separate from XP, normal habits & 365 tree
  const addQuitHabit = useCallback(
    (input) => {
      const nowIso = new Date().toISOString();
      const id = makeId('quit');
      const item = normalizeQuitHabit(
        { ...input, id, slipDates: [], createdAt: nowIso, updatedAt: nowIso },
        id
      );
      stateRef.current.quitHabits = [item, ...stateRef.current.quitHabits];
      setQuitHabits((prev) => [item, ...prev]);
      handleRemoteWrite((uid) => remotePutDoc(uid, 'quitHabits', item.id, item));
      return item;
    },
    [handleRemoteWrite]
  );

  const updateQuitHabit = useCallback(
    (id, patch) => {
      const target = stateRef.current.quitHabits.find((q) => q.id === id);
      if (!target) return;
      const updated = normalizeQuitHabit({ ...target, ...patch, updatedAt: new Date().toISOString() }, id);
      stateRef.current.quitHabits = stateRef.current.quitHabits.map((q) => (q.id === id ? updated : q));
      setQuitHabits((prev) => prev.map((q) => (q.id === id ? updated : q)));
      handleRemoteWrite((uid) => remotePutDoc(uid, 'quitHabits', id, updated));
    },
    [handleRemoteWrite]
  );

  const deleteQuitHabit = useCallback(
    (id) => {
      const removed = stateRef.current.quitHabits.find((q) => q.id === id);
      if (!removed) return;
      stateRef.current.quitHabits = stateRef.current.quitHabits.filter((q) => q.id !== id);
      setQuitHabits((prev) => prev.filter((q) => q.id !== id));
      handleRemoteWrite((uid) => remoteDeleteDoc(uid, 'quitHabits', id));
      showToast('Quit habit removed', {
        actionLabel: 'Undo',
        onAction: () => {
          stateRef.current.quitHabits = [removed, ...stateRef.current.quitHabits];
          setQuitHabits((prev) => [removed, ...prev]);
          handleRemoteWrite((uid) => remotePutDoc(uid, 'quitHabits', removed.id, removed));
        },
      });
    },
    [handleRemoteWrite, showToast]
  );

  const logQuitSlip = useCallback(
    (id, dateKey = todayKey) => {
      const target = stateRef.current.quitHabits.find((q) => q.id === id);
      if (!target) return;
      const prevSlips = Array.isArray(target.slipDates) ? [...target.slipDates] : [];
      if (prevSlips.includes(dateKey)) return;
      const nextSlips = [...prevSlips, dateKey].sort();
      updateQuitHabit(id, { slipDates: nextSlips });
      showToast('Slip logged — your history and best streak are safe', {
        actionLabel: 'Undo',
        onAction: () => {
          updateQuitHabit(id, { slipDates: prevSlips });
        },
      });
    },
    [todayKey, updateQuitHabit, showToast]
  );

  // Notes CRUD (users/{uid}/notes/{noteId})
  const addNote = useCallback(
    (input = {}) => {
      const nowIso = new Date().toISOString();
      const id = makeId('note');
      const note = normalizeNote(
        {
          ...input,
          id,
          createdAt: nowIso,
          updatedAt: nowIso,
        },
        id
      );
      stateRef.current.notes = [note, ...stateRef.current.notes];
      setNotes((prev) => [note, ...prev]);
      handleRemoteWrite((uid) => remotePutDoc(uid, 'notes', note.id, note));
      return note;
    },
    [handleRemoteWrite]
  );

  const updateNote = useCallback(
    (id, patch) => {
      const target = stateRef.current.notes.find((n) => n.id === id);
      if (!target) return null;
      const updated = normalizeNote(
        { ...target, ...patch, id, updatedAt: new Date().toISOString() },
        id
      );
      stateRef.current.notes = stateRef.current.notes.map((n) => (n.id === id ? updated : n));
      setNotes((prev) => prev.map((n) => (n.id === id ? updated : n)));
      handleRemoteWrite((uid) => remotePutDoc(uid, 'notes', id, updated));
      return updated;
    },
    [handleRemoteWrite]
  );

  const toggleNotePin = useCallback(
    (id) => {
      const target = stateRef.current.notes.find((n) => n.id === id);
      if (!target) return;
      updateNote(id, { pinned: !target.pinned });
    },
    [updateNote]
  );

  const deleteNote = useCallback(
    (id) => {
      const removed = stateRef.current.notes.find((n) => n.id === id);
      if (!removed) return;
      stateRef.current.notes = stateRef.current.notes.filter((n) => n.id !== id);
      setNotes((prev) => prev.filter((n) => n.id !== id));
      handleRemoteWrite((uid) => remoteDeleteDoc(uid, 'notes', id));
      showToast('Note deleted', {
        actionLabel: 'Undo',
        onAction: () => {
          stateRef.current.notes = [removed, ...stateRef.current.notes];
          setNotes((prev) => [removed, ...prev]);
          handleRemoteWrite((uid) => remotePutDoc(uid, 'notes', removed.id, removed));
        },
      });
    },
    [handleRemoteWrite, showToast]
  );

  // Goals CRUD (users/{uid}/goals/{goalId}) — separate from task/habit XP
  const addGoal = useCallback(
    (input = {}) => {
      const nowIso = new Date().toISOString();
      const id = makeId('goal');
      const goal = normalizeGoal(
        { ...input, id, createdAt: nowIso, updatedAt: nowIso },
        id
      );
      stateRef.current.goals = [goal, ...stateRef.current.goals];
      setGoals((prev) => [goal, ...prev]);
      handleRemoteWrite((uid) => remotePutDoc(uid, 'goals', goal.id, goal));
      return goal;
    },
    [handleRemoteWrite]
  );

  const updateGoal = useCallback(
    (id, patch) => {
      const target = stateRef.current.goals.find((g) => g.id === id);
      if (!target) return null;
      const updated = normalizeGoal(
        { ...target, ...patch, id, updatedAt: new Date().toISOString() },
        id
      );
      stateRef.current.goals = stateRef.current.goals.map((g) => (g.id === id ? updated : g));
      setGoals((prev) => prev.map((g) => (g.id === id ? updated : g)));
      handleRemoteWrite((uid) => remotePutDoc(uid, 'goals', id, updated));
      return updated;
    },
    [handleRemoteWrite]
  );

  const toggleGoalMilestone = useCallback(
    (goalId, milestoneId) => {
      const target = stateRef.current.goals.find((g) => g.id === goalId);
      if (!target) return;
      const nextMilestones = (target.milestones || []).map((m) =>
        m.id === milestoneId ? { ...m, done: !m.done } : m
      );
      const allDone = nextMilestones.length > 0 && nextMilestones.every((m) => m.done);
      const patch = {
        milestones: nextMilestones,
        ...(target.progressMode === 'milestones' && nextMilestones.length > 0
          ? {
              completed: allDone,
              completedDate: allDone ? todayKey : null,
            }
          : {}),
      };
      updateGoal(goalId, patch);
      if (target.progressMode === 'milestones' && allDone && !target.completed) {
        showToast('Goal reached — every milestone complete!', { tone: 'success' });
      }
    },
    [todayKey, updateGoal, showToast]
  );

  const addGoalMilestone = useCallback(
    (goalId, title, targetDate = '') => {
      const target = stateRef.current.goals.find((g) => g.id === goalId);
      const clean = String(title || '').trim().slice(0, 140);
      if (!target || !clean) return;
      const ms = { id: makeId('ms'), title: clean, done: false, targetDate: targetDate || '' };
      const nextMilestones = [...(target.milestones || []), ms];
      updateGoal(goalId, {
        milestones: nextMilestones,
        completed: target.progressMode === 'milestones' ? false : target.completed,
        completedDate: target.progressMode === 'milestones' ? null : target.completedDate,
      });
    },
    [updateGoal]
  );

  const deleteGoalMilestone = useCallback(
    (goalId, milestoneId) => {
      const target = stateRef.current.goals.find((g) => g.id === goalId);
      if (!target) return;
      const nextMilestones = (target.milestones || []).filter((m) => m.id !== milestoneId);
      updateGoal(goalId, { milestones: nextMilestones });
    },
    [updateGoal]
  );

  const setGoalProgress = useCallback(
    (goalId, progressValue) => {
      const clamped = Math.max(0, Math.min(100, Math.round(Number(progressValue) || 0)));
      const isDone = clamped >= 100;
      updateGoal(goalId, {
        progressMode: 'manual',
        manualProgress: clamped,
        completed: isDone,
        completedDate: isDone ? todayKey : null,
      });
    },
    [todayKey, updateGoal]
  );

  const toggleGoalComplete = useCallback(
    (goalId) => {
      const target = stateRef.current.goals.find((g) => g.id === goalId);
      if (!target) return;
      const nextDone = !target.completed;
      const patch = {
        completed: nextDone,
        completedDate: nextDone ? todayKey : null,
        ...(nextDone && target.progressMode === 'manual' ? { manualProgress: 100 } : {}),
        ...(!nextDone && target.progressMode === 'manual' && target.manualProgress >= 100 ? { manualProgress: 80 } : {}),
      };
      updateGoal(goalId, patch);
      showToast(nextDone ? 'Goal marked complete' : 'Goal reopened', {
        tone: nextDone ? 'success' : 'default',
      });
    },
    [todayKey, updateGoal, showToast]
  );

  const deleteGoal = useCallback(
    (id) => {
      const removed = stateRef.current.goals.find((g) => g.id === id);
      if (!removed) return;
      stateRef.current.goals = stateRef.current.goals.filter((g) => g.id !== id);
      setGoals((prev) => prev.filter((g) => g.id !== id));
      handleRemoteWrite((uid) => remoteDeleteDoc(uid, 'goals', id));
      showToast('Goal deleted', {
        actionLabel: 'Undo',
        onAction: () => {
          stateRef.current.goals = [removed, ...stateRef.current.goals];
          setGoals((prev) => [removed, ...prev]);
          handleRemoteWrite((uid) => remotePutDoc(uid, 'goals', removed.id, removed));
        },
      });
    },
    [handleRemoteWrite, showToast]
  );

  // Focus Sessions CRUD (users/{uid}/focusSessions/{sessionId}) — separate from task/habit XP
  const addFocusSession = useCallback(
    (input = {}) => {
      const nowIso = new Date().toISOString();
      const id = makeId('focus');
      const session = normalizeFocusSession(
        {
          ...input,
          id,
          date: input.date || todayKey,
          completedAt: input.completedAt || nowIso,
        },
        id
      );
      stateRef.current.focusSessions = [session, ...stateRef.current.focusSessions];
      setFocusSessions((prev) => [session, ...prev]);
      handleRemoteWrite((uid) => remotePutDoc(uid, 'focusSessions', session.id, session));
      return session;
    },
    [todayKey, handleRemoteWrite]
  );

  const deleteFocusSession = useCallback(
    (id) => {
      const removed = stateRef.current.focusSessions.find((s) => s.id === id);
      if (!removed) return;
      stateRef.current.focusSessions = stateRef.current.focusSessions.filter((s) => s.id !== id);
      setFocusSessions((prev) => prev.filter((s) => s.id !== id));
      handleRemoteWrite((uid) => remoteDeleteDoc(uid, 'focusSessions', id));
      showToast('Session removed', {
        actionLabel: 'Undo',
        onAction: () => {
          stateRef.current.focusSessions = [removed, ...stateRef.current.focusSessions];
          setFocusSessions((prev) => [removed, ...prev]);
          handleRemoteWrite((uid) => remotePutDoc(uid, 'focusSessions', removed.id, removed));
        },
      });
    },
    [handleRemoteWrite, showToast]
  );

  // Finance CRUD (users/{uid}/financeEntries & users/{uid}/savingsGoals) — private manual log in INR
  const addFinanceEntry = useCallback(
    (input = {}) => {
      const nowIso = new Date().toISOString();
      const id = makeId('fin');
      const entry = normalizeFinanceEntry(
        { ...input, id, createdAt: nowIso, updatedAt: nowIso },
        id
      );
      if (entry.amount <= 0) return null;
      stateRef.current.financeEntries = [entry, ...stateRef.current.financeEntries];
      setFinanceEntries((prev) => [entry, ...prev]);
      handleRemoteWrite((uid) => remotePutDoc(uid, 'financeEntries', entry.id, entry));
      return entry;
    },
    [handleRemoteWrite]
  );

  const updateFinanceEntry = useCallback(
    (id, patch) => {
      const target = stateRef.current.financeEntries.find((e) => e.id === id);
      if (!target) return null;
      const updated = normalizeFinanceEntry(
        { ...target, ...patch, id, updatedAt: new Date().toISOString() },
        id
      );
      if (updated.amount <= 0) return null;
      stateRef.current.financeEntries = stateRef.current.financeEntries.map((e) => (e.id === id ? updated : e));
      setFinanceEntries((prev) => prev.map((e) => (e.id === id ? updated : e)));
      handleRemoteWrite((uid) => remotePutDoc(uid, 'financeEntries', id, updated));
      return updated;
    },
    [handleRemoteWrite]
  );

  const deleteFinanceEntry = useCallback(
    (id) => {
      const removed = stateRef.current.financeEntries.find((e) => e.id === id);
      if (!removed) return;
      stateRef.current.financeEntries = stateRef.current.financeEntries.filter((e) => e.id !== id);
      setFinanceEntries((prev) => prev.filter((e) => e.id !== id));
      handleRemoteWrite((uid) => remoteDeleteDoc(uid, 'financeEntries', id));
      showToast('Entry deleted', {
        actionLabel: 'Undo',
        onAction: () => {
          stateRef.current.financeEntries = [removed, ...stateRef.current.financeEntries];
          setFinanceEntries((prev) => [removed, ...prev]);
          handleRemoteWrite((uid) => remotePutDoc(uid, 'financeEntries', removed.id, removed));
        },
      });
    },
    [handleRemoteWrite, showToast]
  );

  const addSavingsGoal = useCallback(
    (input = {}) => {
      const nowIso = new Date().toISOString();
      const id = makeId('sav');
      const goal = normalizeSavingsGoal(
        { ...input, id, createdAt: nowIso, updatedAt: nowIso },
        id
      );
      stateRef.current.savingsGoals = [goal, ...stateRef.current.savingsGoals];
      setSavingsGoals((prev) => [goal, ...prev]);
      handleRemoteWrite((uid) => remotePutDoc(uid, 'savingsGoals', goal.id, goal));
      return goal;
    },
    [handleRemoteWrite]
  );

  const updateSavingsGoal = useCallback(
    (id, patch) => {
      const target = stateRef.current.savingsGoals.find((g) => g.id === id);
      if (!target) return null;
      const updated = normalizeSavingsGoal(
        { ...target, ...patch, id, updatedAt: new Date().toISOString() },
        id
      );
      stateRef.current.savingsGoals = stateRef.current.savingsGoals.map((g) => (g.id === id ? updated : g));
      setSavingsGoals((prev) => prev.map((g) => (g.id === id ? updated : g)));
      handleRemoteWrite((uid) => remotePutDoc(uid, 'savingsGoals', id, updated));
      return updated;
    },
    [handleRemoteWrite]
  );

  const contributeSavingsGoal = useCallback(
    (id, delta) => {
      const target = stateRef.current.savingsGoals.find((g) => g.id === id);
      if (!target) return;
      const amount = Number(delta) || 0;
      if (amount === 0) return;
      const nextSaved = Math.max(0, Math.round((target.savedAmount + amount) * 100) / 100);
      updateSavingsGoal(id, { savedAmount: nextSaved });
    },
    [updateSavingsGoal]
  );

  const deleteSavingsGoal = useCallback(
    (id) => {
      const removed = stateRef.current.savingsGoals.find((g) => g.id === id);
      if (!removed) return;
      stateRef.current.savingsGoals = stateRef.current.savingsGoals.filter((g) => g.id !== id);
      setSavingsGoals((prev) => prev.filter((g) => g.id !== id));
      handleRemoteWrite((uid) => remoteDeleteDoc(uid, 'savingsGoals', id));
      showToast('Savings goal removed', {
        actionLabel: 'Undo',
        onAction: () => {
          stateRef.current.savingsGoals = [removed, ...stateRef.current.savingsGoals];
          setSavingsGoals((prev) => [removed, ...prev]);
          handleRemoteWrite((uid) => remotePutDoc(uid, 'savingsGoals', removed.id, removed));
        },
      });
    },
    [handleRemoteWrite, showToast]
  );

  // JSON Export / Import
  const exportData = useCallback(() => {
    const payload = buildExportPayload({ tasks, events, habits, habitLogs, dailyNotes, plannerPages, libraryItems, quitHabits, notes, goals, focusSessions, financeEntries, savingsGoals, settings });
    downloadJsonFile(payload, `q-planner-backup-${todayKey}.json`);
    showToast('Backup exported as JSON', { tone: 'success' });
  }, [tasks, events, habits, habitLogs, dailyNotes, plannerPages, libraryItems, quitHabits, notes, goals, focusSessions, financeEntries, savingsGoals, settings, todayKey, showToast]);

  const importData = useCallback(
    async (jsonText) => {
      const parsed = parseAndValidateImport(jsonText);
      const nextSettings = parsed.settings ? { ...DEFAULT_SETTINGS, ...parsed.settings } : settings;
      const nextPages = parsed.plannerPages || {};
      const nextLibrary = parsed.libraryItems || [];
      const nextQuit = parsed.quitHabits || [];
      const nextNotes = parsed.notes || [];
      const nextGoals = parsed.goals || [];
      const nextFocus = parsed.focusSessions || [];
      const nextFinance = parsed.financeEntries || [];
      const nextSavings = parsed.savingsGoals || [];
      setTasks(parsed.tasks);
      setEvents(parsed.events);
      setHabits(parsed.habits);
      setHabitLogs(parsed.habitLogs);
      setDailyNotes(parsed.dailyNotes);
      setPlannerPages(nextPages);
      setLibraryItems(nextLibrary);
      setQuitHabits(nextQuit);
      setNotes(nextNotes);
      setGoals(nextGoals);
      setFocusSessions(nextFocus);
      setFinanceEntries(nextFinance);
      setSavingsGoals(nextSavings);
      setSettings(nextSettings);

      const ops = [
        ...tasks.map((t) => ({ type: 'delete', col: 'tasks', id: t.id })),
        ...events.map((e) => ({ type: 'delete', col: 'events', id: e.id })),
        ...habits.map((h) => ({ type: 'delete', col: 'habits', id: h.id })),
        ...Object.keys(habitLogs).map((dk) => ({ type: 'delete', col: 'habitLogs', id: dk })),
        ...Object.keys(dailyNotes).map((dk) => ({ type: 'delete', col: 'dailyNotes', id: dk })),
        ...Object.keys(plannerPages).map((pid) => ({ type: 'delete', col: 'plannerPages', id: pid })),
        ...libraryItems.map((l) => ({ type: 'delete', col: 'libraryItems', id: l.id })),
        ...quitHabits.map((q) => ({ type: 'delete', col: 'quitHabits', id: q.id })),
        ...notes.map((n) => ({ type: 'delete', col: 'notes', id: n.id })),
        ...goals.map((g) => ({ type: 'delete', col: 'goals', id: g.id })),
        ...focusSessions.map((s) => ({ type: 'delete', col: 'focusSessions', id: s.id })),
        ...financeEntries.map((f) => ({ type: 'delete', col: 'financeEntries', id: f.id })),
        ...savingsGoals.map((sg) => ({ type: 'delete', col: 'savingsGoals', id: sg.id })),
        ...parsed.tasks.map((t) => ({ type: 'set', col: 'tasks', id: t.id, data: t })),
        ...parsed.events.map((e) => ({ type: 'set', col: 'events', id: e.id, data: e })),
        ...parsed.habits.map((h) => ({ type: 'set', col: 'habits', id: h.id, data: h })),
        ...Object.entries(parsed.habitLogs).map(([dk, data]) => ({
          type: 'set',
          col: 'habitLogs',
          id: dk,
          data,
        })),
        ...Object.entries(parsed.dailyNotes).map(([dk, data]) => ({
          type: 'set',
          col: 'dailyNotes',
          id: dk,
          data,
        })),
        ...Object.entries(nextPages).map(([pid, data]) => ({
          type: 'set',
          col: 'plannerPages',
          id: pid,
          data,
        })),
        ...nextLibrary.map((l) => ({ type: 'set', col: 'libraryItems', id: l.id, data: l })),
        ...nextQuit.map((q) => ({ type: 'set', col: 'quitHabits', id: q.id, data: q })),
        ...nextNotes.map((n) => ({ type: 'set', col: 'notes', id: n.id, data: n })),
        ...nextGoals.map((g) => ({ type: 'set', col: 'goals', id: g.id, data: g })),
        ...nextFocus.map((s) => ({ type: 'set', col: 'focusSessions', id: s.id, data: s })),
        ...nextFinance.map((f) => ({ type: 'set', col: 'financeEntries', id: f.id, data: f })),
        ...nextSavings.map((sg) => ({ type: 'set', col: 'savingsGoals', id: sg.id, data: sg })),
        { type: 'set', col: 'meta', id: 'settings', data: nextSettings },
      ];
      await handleRemoteWrite((uid) => remoteBatchWrite(uid, ops));
      showToast(
        `Backup imported (${parsed.tasks.length} tasks, ${nextFinance.length} finance entries, ${nextSavings.length} savings goals)`,
        { tone: 'success' }
      );
      return EMPTY_STATE;
    },
    [tasks, events, habits, habitLogs, dailyNotes, plannerPages, libraryItems, quitHabits, notes, goals, focusSessions, financeEntries, savingsGoals, settings, handleRemoteWrite, showToast]
  );

  // Derived real stats (XP, level, streaks, daily completion)
  const xp = useMemo(
    () => calculateXP(tasks, habitLogs, todayKey),
    [tasks, habitLogs, todayKey]
  );

  const streaks = useMemo(
    () => calculateStreaks(tasks, habitLogs, todayKey),
    [tasks, habitLogs, todayKey]
  );

  const hasAnyData = tasks.length > 0 || events.length > 0 || habits.length > 0;

  const displayName = useMemo(() => {
    if (settings.displayName?.trim()) return settings.displayName.trim();
    if (user?.displayName) return user.displayName.split(' ')[0];
    return '';
  }, [settings.displayName, user]);

  const value = useMemo(
    () => ({
      // Data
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
      todayKey,
      hasAnyData,
      hasDemoData,
      displayName,
      // Real metrics
      xp,
      streaks,
      // Auth & sync
      isFirebaseConfigured,
      user,
      authLoading,
      inviteStatus,
      isOwner,
      recheckInvite,
      dataLoading,
      isOnline,
      syncStatus,
      signIn,
      signOut,
      // Mutations
      updateSettings,
      addTask,
      updateTask,
      toggleTaskComplete,
      deleteTask,
      addEvent,
      updateEvent,
      deleteEvent,
      addHabit,
      updateHabit,
      deleteHabit,
      toggleHabitCompletion,
      setHabitProgress,
      pourWater,
      updateDailyNote,
      savePlannerPage,
      deletePlannerPage,
      addLibraryItem,
      updateLibraryItem,
      logLibraryProgress,
      deleteLibraryItem,
      addQuitHabit,
      updateQuitHabit,
      deleteQuitHabit,
      logQuitSlip,
      addNote,
      updateNote,
      toggleNotePin,
      deleteNote,
      addGoal,
      updateGoal,
      toggleGoalMilestone,
      addGoalMilestone,
      deleteGoalMilestone,
      setGoalProgress,
      toggleGoalComplete,
      deleteGoal,
      addFocusSession,
      deleteFocusSession,
      addFinanceEntry,
      updateFinanceEntry,
      deleteFinanceEntry,
      addSavingsGoal,
      updateSavingsGoal,
      contributeSavingsGoal,
      deleteSavingsGoal,
      loadDemoData,
      resetDemoData,
      clearAllData,
      exportData,
      importData,
    }),
    [
      tasks, events, habits, habitLogs, dailyNotes, plannerPages, libraryItems, quitHabits, notes, goals, focusSessions, financeEntries, savingsGoals, settings, todayKey,
      hasAnyData, hasDemoData, displayName, xp, streaks,
      user, authLoading, inviteStatus, isOwner, recheckInvite, dataLoading, isOnline, syncStatus,
      signIn, signOut, updateSettings, addTask, updateTask, toggleTaskComplete,
      deleteTask, addEvent, updateEvent, deleteEvent, addHabit, updateHabit,
      deleteHabit, toggleHabitCompletion, setHabitProgress, pourWater, updateDailyNote,
      savePlannerPage, deletePlannerPage, addLibraryItem, updateLibraryItem, logLibraryProgress, deleteLibraryItem,
      addQuitHabit, updateQuitHabit, deleteQuitHabit, logQuitSlip, addNote, updateNote, toggleNotePin, deleteNote,
      addGoal, updateGoal, toggleGoalMilestone, addGoalMilestone, deleteGoalMilestone, setGoalProgress, toggleGoalComplete, deleteGoal,
      addFocusSession, deleteFocusSession, addFinanceEntry, updateFinanceEntry, deleteFinanceEntry,
      addSavingsGoal, updateSavingsGoal, contributeSavingsGoal, deleteSavingsGoal, loadDemoData,
      resetDemoData, clearAllData, exportData, importData,
    ]
  );

  return <PlannerContext.Provider value={value}>{children}</PlannerContext.Provider>;
}

export function usePlanner() {
  const ctx = useContext(PlannerContext);
  if (!ctx) throw new Error('usePlanner must be used within PlannerProvider');
  return ctx;
}
