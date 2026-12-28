// User-isolated Firestore CRUD & real-time listeners (Spark Plan)
import {
  collection,
  doc,
  setDoc,
  deleteDoc,
  onSnapshot,
  writeBatch,
} from 'firebase/firestore';
import { db } from './firebase';
import { normalizeInviteEmail } from '../utils/inviteUtils';

export function subscribeInviteDoc(email, callbacks) {
  const normalized = normalizeInviteEmail(email);
  if (!db || !normalized) return () => {};

  return onSnapshot(
    doc(db, 'allowedUsers', normalized),
    { includeMetadataChanges: true },
    (snap) => {
      callbacks.onSnapshot?.({
        exists: snap.exists(),
        fromCache: snap.metadata.fromCache,
        role: snap.exists() ? (snap.data()?.role ?? null) : null,
      });
    },
    (err) => callbacks.onError?.(err)
  );
}

function userCol(uid, name) {
  return collection(db, 'users', uid, name);
}

function userDoc(uid, colName, docId) {
  return doc(db, 'users', uid, colName, docId);
}

export function subscribeUserData(uid, callbacks) {
  if (!db || !uid) return () => {};

  const snapshotMeta = {
    tasks: { pending: false, fromCache: false },
    events: { pending: false, fromCache: false },
    habits: { pending: false, fromCache: false },
    habitLogs: { pending: false, fromCache: false },
    dailyNotes: { pending: false, fromCache: false },
    plannerPages: { pending: false, fromCache: false },
    libraryItems: { pending: false, fromCache: false },
    quitHabits: { pending: false, fromCache: false },
    notes: { pending: false, fromCache: false },
    goals: { pending: false, fromCache: false },
    focusSessions: { pending: false, fromCache: false },
    financeEntries: { pending: false, fromCache: false },
    savingsGoals: { pending: false, fromCache: false },
    settings: { pending: false, fromCache: false },
  };

  function emitSyncMeta() {
    const anyPending = Object.values(snapshotMeta).some((m) => m.pending);
    const anyCache = Object.values(snapshotMeta).some((m) => m.fromCache);
    callbacks.onSyncMeta?.({ pending: anyPending, fromCache: anyCache });
  }

  const unsubs = [
    onSnapshot(
      userCol(uid, 'tasks'),
      { includeMetadataChanges: true },
      (snap) => {
        snapshotMeta.tasks = { pending: snap.metadata.hasPendingWrites, fromCache: snap.metadata.fromCache };
        callbacks.onTasks(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
        emitSyncMeta();
      },
      (err) => callbacks.onError?.(err)
    ),
    onSnapshot(
      userCol(uid, 'events'),
      { includeMetadataChanges: true },
      (snap) => {
        snapshotMeta.events = { pending: snap.metadata.hasPendingWrites, fromCache: snap.metadata.fromCache };
        callbacks.onEvents(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
        emitSyncMeta();
      },
      (err) => callbacks.onError?.(err)
    ),
    onSnapshot(
      userCol(uid, 'habits'),
      { includeMetadataChanges: true },
      (snap) => {
        snapshotMeta.habits = { pending: snap.metadata.hasPendingWrites, fromCache: snap.metadata.fromCache };
        callbacks.onHabits(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
        emitSyncMeta();
      },
      (err) => callbacks.onError?.(err)
    ),
    onSnapshot(
      userCol(uid, 'habitLogs'),
      { includeMetadataChanges: true },
      (snap) => {
        snapshotMeta.habitLogs = { pending: snap.metadata.hasPendingWrites, fromCache: snap.metadata.fromCache };
        const map = {};
        snap.docs.forEach((d) => {
          map[d.id] = d.data();
        });
        callbacks.onHabitLogs(map);
        emitSyncMeta();
      },
      (err) => callbacks.onError?.(err)
    ),
    onSnapshot(
      userCol(uid, 'dailyNotes'),
      { includeMetadataChanges: true },
      (snap) => {
        snapshotMeta.dailyNotes = { pending: snap.metadata.hasPendingWrites, fromCache: snap.metadata.fromCache };
        const map = {};
        snap.docs.forEach((d) => {
          map[d.id] = d.data();
        });
        callbacks.onDailyNotes(map);
        emitSyncMeta();
      },
      (err) => callbacks.onError?.(err)
    ),
    onSnapshot(
      userCol(uid, 'plannerPages'),
      { includeMetadataChanges: true },
      (snap) => {
        snapshotMeta.plannerPages = { pending: snap.metadata.hasPendingWrites, fromCache: snap.metadata.fromCache };
        const map = {};
        snap.docs.forEach((d) => {
          map[d.id] = d.data();
        });
        callbacks.onPlannerPages?.(map);
        emitSyncMeta();
      },
      (err) => callbacks.onError?.(err)
    ),
    onSnapshot(
      userCol(uid, 'libraryItems'),
      { includeMetadataChanges: true },
      (snap) => {
        snapshotMeta.libraryItems = { pending: snap.metadata.hasPendingWrites, fromCache: snap.metadata.fromCache };
        callbacks.onLibraryItems?.(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
        emitSyncMeta();
      },
      (err) => callbacks.onError?.(err)
    ),
    onSnapshot(
      userCol(uid, 'quitHabits'),
      { includeMetadataChanges: true },
      (snap) => {
        snapshotMeta.quitHabits = { pending: snap.metadata.hasPendingWrites, fromCache: snap.metadata.fromCache };
        callbacks.onQuitHabits?.(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
        emitSyncMeta();
      },
      (err) => callbacks.onError?.(err)
    ),
    onSnapshot(
      userCol(uid, 'notes'),
      { includeMetadataChanges: true },
      (snap) => {
        snapshotMeta.notes = { pending: snap.metadata.hasPendingWrites, fromCache: snap.metadata.fromCache };
        callbacks.onNotes?.(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
        emitSyncMeta();
      },
      (err) => callbacks.onError?.(err)
    ),
    onSnapshot(
      userCol(uid, 'goals'),
      { includeMetadataChanges: true },
      (snap) => {
        snapshotMeta.goals = { pending: snap.metadata.hasPendingWrites, fromCache: snap.metadata.fromCache };
        callbacks.onGoals?.(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
        emitSyncMeta();
      },
      (err) => callbacks.onError?.(err)
    ),
    onSnapshot(
      userCol(uid, 'focusSessions'),
      { includeMetadataChanges: true },
      (snap) => {
        snapshotMeta.focusSessions = { pending: snap.metadata.hasPendingWrites, fromCache: snap.metadata.fromCache };
        callbacks.onFocusSessions?.(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
        emitSyncMeta();
      },
      (err) => callbacks.onError?.(err)
    ),
    onSnapshot(
      userCol(uid, 'financeEntries'),
      { includeMetadataChanges: true },
      (snap) => {
        snapshotMeta.financeEntries = { pending: snap.metadata.hasPendingWrites, fromCache: snap.metadata.fromCache };
        callbacks.onFinanceEntries?.(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
        emitSyncMeta();
      },
      (err) => callbacks.onError?.(err)
    ),
    onSnapshot(
      userCol(uid, 'savingsGoals'),
      { includeMetadataChanges: true },
      (snap) => {
        snapshotMeta.savingsGoals = { pending: snap.metadata.hasPendingWrites, fromCache: snap.metadata.fromCache };
        callbacks.onSavingsGoals?.(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
        emitSyncMeta();
      },
      (err) => callbacks.onError?.(err)
    ),
    onSnapshot(
      userDoc(uid, 'meta', 'settings'),
      { includeMetadataChanges: true },
      (snap) => {
        snapshotMeta.settings = { pending: snap.metadata.hasPendingWrites, fromCache: snap.metadata.fromCache };
        if (snap.exists()) {
          callbacks.onSettings(snap.data());
        }
        emitSyncMeta();
      },
      (err) => callbacks.onError?.(err)
    ),
  ];

  return () => unsubs.forEach((fn) => fn());
}

export async function remotePutDoc(uid, colName, docId, data) {
  if (!db || !uid) return;
  await setDoc(userDoc(uid, colName, docId), data, { merge: true });
}

export async function remoteDeleteDoc(uid, colName, docId) {
  if (!db || !uid) return;
  await deleteDoc(userDoc(uid, colName, docId));
}

export async function remotePutSettings(uid, settings) {
  if (!db || !uid) return;
  await setDoc(userDoc(uid, 'meta', 'settings'), settings, { merge: true });
}

export async function remoteBatchWrite(uid, ops) {
  if (!db || !uid || !ops.length) return;
  // Firestore batch limit is 500 ops; chunk safely
  for (let i = 0; i < ops.length; i += 400) {
    const batch = writeBatch(db);
    const slice = ops.slice(i, i + 400);
    for (const op of slice) {
      const ref = op.col === 'meta'
        ? userDoc(uid, 'meta', op.id)
        : userDoc(uid, op.col, op.id);
      if (op.type === 'delete') {
        batch.delete(ref);
      } else {
        batch.set(ref, op.data, { merge: Boolean(op.merge) });
      }
    }
    await batch.commit();
  }
}
