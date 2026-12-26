import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Heart,
  ListChecks,
  Pencil,
  Plus,
  Repeat,
  Search,
  Star,
  Trash2,
} from 'lucide-react';
import { usePlanner } from '../context/PlannerContext';
import { useToast } from '../context/ToastContext';
import { CATEGORIES, MOOD_OPTIONS, getCategory } from '../utils/categories';
import {
  addDays,
  formatEyebrowDate,
  formatLongDayTitle,
  formatShortDate,
  formatTimeDisplay,
  pad2,
  timeToMinutes,
} from '../utils/dateUtils';
import { isHabitDoneOnDate } from '../utils/gamification';
import { PRIORITY_LEVELS } from '../utils/schemas';

const HOURS = Array.from({ length: 17 }, (_, i) => i + 6); // 06:00 – 22:00

const FILTER_OPTIONS = [
  { id: 'all', label: 'All' },
  { id: 'active', label: 'Active' },
  { id: 'done', label: 'Done' },
  { id: 'high', label: 'High priority' },
  { id: 'recurring', label: 'Recurring' },
];

function getPriorityMeta(level) {
  return PRIORITY_LEVELS.find((p) => p.id === level) || PRIORITY_LEVELS[1];
}

export function DailyPlannerPage({ initialDate, onOpenQuickAdd, onEditItem }) {
  const {
    tasks,
    events,
    habits,
    habitLogs,
    dailyNotes,
    settings,
    todayKey,
    addTask,
    updateTask,
    deleteTask,
    toggleTaskComplete,
    toggleHabitCompletion,
    updateDailyNote,
    pourWater,
  } = usePlanner();
  const { showToast } = useToast();

  const [selectedDate, setSelectedDate] = useState(initialDate || todayKey);
  const [taskDraft, setTaskDraft] = useState('');
  const [draftPriority, setDraftPriority] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [expandedTaskId, setExpandedTaskId] = useState(null);
  const [subtaskDrafts, setSubtaskDrafts] = useState({});

  // Autosave state for brain dump & end-of-day reflection
  const noteRecord = dailyNotes[selectedDate] || {};
  const [brainDump, setBrainDump] = useState(noteRecord.note || '');
  const [reflection, setReflection] = useState({
    wins: noteRecord.reflection?.wins || '',
    drained: noteRecord.reflection?.drained || '',
    grateful: noteRecord.reflection?.grateful || '',
    tomorrow: noteRecord.reflection?.tomorrow || '',
  });
  const [saveState, setSaveState] = useState('saved'); // 'saved' | 'saving'
  const saveTimerRef = useRef(null);

  useEffect(() => {
    const rec = dailyNotes[selectedDate] || {};
    setBrainDump(rec.note || '');
    setReflection({
      wins: rec.reflection?.wins || '',
      drained: rec.reflection?.drained || '',
      grateful: rec.reflection?.grateful || '',
      tomorrow: rec.reflection?.tomorrow || '',
    });
    setSaveState('saved');
    // Reset only when date changes so typing doesn't get clobbered
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedDate]);

  useEffect(() => {
    return () => {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    };
  }, []);

  const scheduleAutosave = (patch) => {
    setSaveState('saving');
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    saveTimerRef.current = setTimeout(() => {
      updateDailyNote(selectedDate, patch);
      setSaveState('saved');
    }, 450);
  };

  const dayTasks = useMemo(
    () =>
      tasks
        .filter((t) => t.date === selectedDate || (selectedDate === todayKey && !t.date))
        .sort((a, b) => {
          if (a.completed !== b.completed) return a.completed ? 1 : -1;
          if (a.priority !== b.priority) return a.priority ? -1 : 1;
          const rank = { high: 0, medium: 1, low: 2 };
          return (rank[a.priorityLevel] ?? 1) - (rank[b.priorityLevel] ?? 1);
        }),
    [tasks, selectedDate, todayKey]
  );

  const filteredTasks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return dayTasks.filter((t) => {
      if (statusFilter === 'active' && t.completed) return false;
      if (statusFilter === 'done' && !t.completed) return false;
      if (statusFilter === 'high' && t.priorityLevel !== 'high' && !t.priority) return false;
      if (statusFilter === 'recurring' && (!t.recurrence || t.recurrence === 'none')) return false;
      if (categoryFilter !== 'all' && t.category !== categoryFilter) return false;
      if (q) {
        const subMatch = (t.subtasks || []).some((s) => s.title.toLowerCase().includes(q));
        const textMatch =
          t.title.toLowerCase().includes(q) || (t.notes || '').toLowerCase().includes(q);
        if (!textMatch && !subMatch) return false;
      }
      return true;
    });
  }, [dayTasks, searchQuery, statusFilter, categoryFilter]);

  const topThree = dayTasks.filter((t) => t.priority).slice(0, 3);
  const taskListItems = filteredTasks;

  const dayEvents = useMemo(
    () =>
      events
        .filter((e) => e.date === selectedDate)
        .sort((a, b) => timeToMinutes(a.startTime) - timeToMinutes(b.startTime)),
    [events, selectedDate]
  );

  const scheduledTasks = useMemo(() => dayTasks.filter((t) => t.scheduledTime), [dayTasks]);

  const waterHabit = habits.find((h) => h.preset === 'water' || h.icon === 'droplet');
  const waterGoal = waterHabit
    ? Math.max(1, Number(waterHabit.targetCount) || 8)
    : Math.max(4, Math.min(12, Number(settings.waterGoal) || 8));
  const currentWater = Number(noteRecord.water) || 0;

  const handleAddTask = (e) => {
    e.preventDefault();
    const clean = taskDraft.trim();
    if (!clean) return;
    addTask({
      title: clean,
      date: selectedDate,
      dueDate: selectedDate,
      priority: draftPriority,
      priorityLevel: draftPriority ? 'high' : 'medium',
      category: 'blush',
    });
    setTaskDraft('');
    setDraftPriority(false);
    showToast('Task added to day', { tone: 'success' });
  };

  const handleToggleSubtask = (task, subId) => {
    const nextSubs = (task.subtasks || []).map((s) =>
      s.id === subId ? { ...s, done: !s.done } : s
    );
    updateTask(task.id, { subtasks: nextSubs });
  };

  const handleAddSubtask = (task, e) => {
    e.preventDefault();
    const val = (subtaskDrafts[task.id] || '').trim();
    if (!val) return;
    const nextSubs = [...(task.subtasks || []), { id: `sub_${Date.now()}`, title: val, done: false }];
    updateTask(task.id, { subtasks: nextSubs });
    setSubtaskDrafts((prev) => ({ ...prev, [task.id]: '' }));
  };

  const handleRemoveSubtask = (task, subId) => {
    updateTask(task.id, { subtasks: (task.subtasks || []).filter((s) => s.id !== subId) });
  };

  const handleReflectionChange = (field, value) => {
    const next = { ...reflection, [field]: value };
    setReflection(next);
    scheduleAutosave({ note: brainDump, reflection: next });
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
      style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-grid)' }}
    >
      {/* Editorial Day Header */}
      <section className="page-hero">
        <div
          className="page-hero-tint"
          style={{ background: 'linear-gradient(125deg, #FFFBFC 28%, #FCE7EC 72%, #E8DFF1 100%)' }}
        />
        <div className="page-hero-content">
          <div className="eyebrow">{formatEyebrowDate(selectedDate)}</div>
          <h1 style={{ fontStyle: 'italic' }}>{formatLongDayTitle(selectedDate)}</h1>
          <p className="page-hero-subtitle">
            {dayTasks.filter((t) => !t.completed).length} tasks left · {dayEvents.length} time blocks ·{' '}
            {habits.filter((h) => isHabitDoneOnDate(habitLogs, selectedDate, h.id)).length}/{habits.length} habits ·{' '}
            <span style={{ color: saveState === 'saving' ? 'var(--gold)' : 'var(--success)' }}>
              {saveState === 'saving' ? 'Saving...' : 'Autosaved'}
            </span>
          </p>
        </div>

        <div className="page-hero-actions">
          <button
            type="button"
            className="btn-icon"
            style={{ background: 'var(--card)', border: '1px solid var(--border)' }}
            onClick={() => setSelectedDate(addDays(selectedDate, -1))}
            aria-label="Previous day"
          >
            <ChevronLeft size={17} />
          </button>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => setSelectedDate(todayKey)}>
            Today
          </button>
          <button
            type="button"
            className="btn-icon"
            style={{ background: 'var(--card)', border: '1px solid var(--border)' }}
            onClick={() => setSelectedDate(addDays(selectedDate, 1))}
            aria-label="Next day"
          >
            <ChevronRight size={17} />
          </button>
          <input
            type="date"
            aria-label="Jump to date"
            className="input"
            style={{ width: 146, padding: '6px 10px', fontSize: 12.5, borderRadius: 999, background: 'var(--card)' }}
            value={selectedDate}
            onChange={(e) => {
              if (e.target.value) setSelectedDate(e.target.value);
            }}
          />
          <button type="button" className="btn btn-primary btn-sm" onClick={() => onOpenQuickAdd('task', selectedDate)}>
            <Plus size={15} />
            New task
          </button>
        </div>
      </section>

      {/* 3-Column Editorial Daily Sheet (mirrors img9.jpeg) */}
      <div className="daily-layout">
        {/* Time Blocks Column */}
        <section className="card" aria-label="Time blocks">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
            <h2 style={{ fontSize: 25, color: 'var(--burgundy)' }}>Time blocks</h2>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              style={{ color: 'var(--burgundy)' }}
              onClick={() => onOpenQuickAdd('event', selectedDate)}
            >
              <Plus size={14} /> Block
            </button>
          </div>

          <div className="daily-timeline">
            {HOURS.map((hour) => {
              const label = formatTimeDisplay(`${pad2(hour)}:00`, settings.timeFormat);
              const hourEvents = dayEvents.filter((e) => Math.floor(timeToMinutes(e.startTime) / 60) === hour);
              const hourTasks = scheduledTasks.filter((t) => Math.floor(timeToMinutes(t.scheduledTime) / 60) === hour);

              return (
                <div key={hour} className="daily-hour-row">
                  <div className="daily-hour-label">{label}</div>
                  <div className="daily-hour-slot">
                    {hourEvents.map((ev) => {
                      const cat = getCategory(ev.category);
                      return (
                        <button
                          key={ev.id}
                          type="button"
                          onClick={() => onEditItem({ kind: 'event', item: ev })}
                          style={{
                            width: '100%',
                            textAlign: 'left',
                            padding: '6px 10px',
                            borderRadius: 10,
                            background: cat.bg,
                            borderLeft: `3px solid ${cat.dot}`,
                            color: cat.ink,
                            fontSize: 13,
                            fontWeight: 500,
                            overflowWrap: 'anywhere',
                            minWidth: 0,
                          }}
                        >
                          {ev.title}{' '}
                          <span className="tabular" style={{ opacity: 0.78, fontSize: 11.5 }}>
                            {formatTimeDisplay(ev.startTime, settings.timeFormat)}
                          </span>
                        </button>
                      );
                    })}
                    {hourTasks.map((t) => {
                      const cat = getCategory(t.category);
                      return (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => onEditItem({ kind: 'task', item: t })}
                          style={{
                            width: '100%',
                            textAlign: 'left',
                            padding: '6px 10px',
                            borderRadius: 10,
                            background: cat.bg,
                            borderLeft: `3px dashed ${cat.dot}`,
                            color: cat.ink,
                            fontSize: 13,
                            overflowWrap: 'anywhere',
                            minWidth: 0,
                            textDecoration: t.completed ? 'line-through' : 'none',
                            opacity: t.completed ? 0.65 : 1,
                          }}
                        >
                          {t.title}
                        </button>
                      );
                    })}
                    {hourEvents.length === 0 && hourTasks.length === 0 && (
                      <button
                        type="button"
                        onClick={() => onOpenQuickAdd('event', selectedDate, `${pad2(hour)}:00`)}
                        aria-label={`Add time block at ${label}`}
                        style={{ flex: 1, minHeight: 28, width: '100%' }}
                      />
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Top Three + Full Filterable To-Do List */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-grid)' }}>
          <section className="card" aria-label="Top three priorities">
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
              <h2 style={{ fontSize: 25, color: 'var(--burgundy)' }}>Top three</h2>
              <span className="chip chip-gold">Starred · +10 XP</span>
            </div>

            {topThree.length === 0 ? (
              <p style={{ color: 'var(--text-secondary)', fontSize: 13.5, padding: '8px 0' }}>
                Star up to three tasks below to keep your focus calm and clear.
              </p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {topThree.map((t) => {
                  const pMeta = getPriorityMeta(t.priorityLevel);
                  return (
                    <div key={t.id} className="task-row" style={{ background: 'var(--card-soft)', border: '1px solid var(--border)' }}>
                      <button
                        type="button"
                        className={`check-circle ${t.completed ? 'checked' : ''}`}
                        onClick={() => toggleTaskComplete(t.id, selectedDate)}
                        aria-label={t.completed ? `Undo ${t.title}` : `Complete ${t.title}`}
                      >
                        {t.completed && <Check size={13} strokeWidth={2.5} />}
                      </button>
                      <button
                        type="button"
                        className={`task-row-title ${t.completed ? 'done' : ''}`}
                        style={{ textAlign: 'left', fontWeight: 500 }}
                        onClick={() => onEditItem({ kind: 'task', item: t })}
                      >
                        {t.title}
                      </button>
                      <span
                        className="chip"
                        style={{ height: 22, padding: '0 8px', fontSize: 11, background: pMeta.bg, color: pMeta.color, borderColor: pMeta.border }}
                      >
                        {pMeta.label}
                      </span>
                      <button
                        type="button"
                        className="btn-icon"
                        style={{ width: 28, height: 28 }}
                        onClick={() => updateTask(t.id, { priority: false })}
                        aria-label="Remove from top three"
                      >
                        <Star size={14} fill="var(--gold)" color="var(--gold)" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          <section className="card" aria-label="To-do list with search and filters">
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
              <h2 style={{ fontSize: 25, color: 'var(--burgundy)' }}>To-do list</h2>
              <span className="tabular" style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
                {taskListItems.length} shown
              </span>
            </div>

            {/* Quick add task */}
            <form onSubmit={handleAddTask} style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
              <input
                type="text"
                className="input"
                placeholder="Add a task for this day..."
                value={taskDraft}
                onChange={(e) => setTaskDraft(e.target.value)}
              />
              <button
                type="button"
                className="btn-icon"
                style={{
                  border: `1px solid ${draftPriority ? '#EBD8B2' : 'var(--border)'}`,
                  background: draftPriority ? 'var(--gold-soft)' : 'var(--card)',
                }}
                onClick={() => setDraftPriority((p) => !p)}
                title="Mark as Top 3 priority"
                aria-label="Toggle priority for new task"
              >
                <Star size={16} fill={draftPriority ? 'var(--gold)' : 'none'} color={draftPriority ? 'var(--gold)' : 'var(--text-muted)'} />
              </button>
              <button
                type="submit"
                className="btn btn-primary"
                style={{ width: 42, height: 42, padding: 0, flexShrink: 0 }}
                aria-label="Add task"
              >
                <Plus size={18} />
              </button>
            </form>

            {/* Search & Filters */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 14 }}>
              <div style={{ display: 'flex', gap: 8 }}>
                <div style={{ position: 'relative', flex: 1 }}>
                  <Search
                    size={15}
                    style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)', pointerEvents: 'none' }}
                  />
                  <input
                    type="search"
                    className="input"
                    style={{ paddingLeft: 34, paddingTop: 8, paddingBottom: 8, fontSize: 13 }}
                    placeholder="Search tasks or subtasks..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                  />
                </div>
                <select
                  aria-label="Filter by category"
                  className="select"
                  style={{ width: 124, padding: '7px 10px', fontSize: 12.5 }}
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value)}
                >
                  <option value="all">All categories</option>
                  {CATEGORIES.map((c) => (
                    <option key={c.id} value={c.id}>{c.label}</option>
                  ))}
                </select>
              </div>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {FILTER_OPTIONS.map((f) => {
                  const active = statusFilter === f.id;
                  return (
                    <button
                      key={f.id}
                      type="button"
                      className={`swatch-btn ${active ? 'active' : ''}`}
                      style={{ padding: '4px 11px', fontSize: 12 }}
                      onClick={() => setStatusFilter(f.id)}
                    >
                      {f.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {taskListItems.length === 0 ? (
              <p style={{ color: 'var(--text-muted)', fontSize: 13.5, padding: '12px 0', textAlign: 'center' }}>
                {dayTasks.length === 0 ? 'No tasks yet for this day.' : 'No tasks match your current filters.'}
              </p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {taskListItems.map((t) => {
                  const cat = getCategory(t.category);
                  const pMeta = getPriorityMeta(t.priorityLevel);
                  const subs = t.subtasks || [];
                  const doneSubs = subs.filter((s) => s.done).length;
                  const isExpanded = expandedTaskId === t.id;
                  const overdue = !t.completed && t.dueDate && t.dueDate < todayKey;

                  return (
                    <div key={t.id} className="planner-task-card">
                      <div className="planner-task-main">
                        <button
                          type="button"
                          className={`check-circle ${t.completed ? 'checked' : ''}`}
                          onClick={() => toggleTaskComplete(t.id, selectedDate)}
                          aria-label={t.completed ? `Undo ${t.title}` : `Complete ${t.title}`}
                        >
                          {t.completed && <Check size={13} strokeWidth={2.5} />}
                        </button>

                        <div style={{ flex: 1, minWidth: 0 }}>
                          <button
                            type="button"
                            className={`task-row-title ${t.completed ? 'done' : ''}`}
                            style={{ textAlign: 'left', display: 'block', width: '100%', fontWeight: 500 }}
                            onClick={() => onEditItem({ kind: 'task', item: t })}
                          >
                            {t.title}
                          </button>
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 4, alignItems: 'center' }}>
                            <span className="chip" style={{ height: 20, padding: '0 7px', fontSize: 10.5, background: cat.bg, color: cat.ink, borderColor: cat.border }}>
                              {cat.label}
                            </span>
                            <span className="chip" style={{ height: 20, padding: '0 7px', fontSize: 10.5, background: pMeta.bg, color: pMeta.color, borderColor: pMeta.border }}>
                              {pMeta.label}
                            </span>
                            {t.recurrence && t.recurrence !== 'none' && (
                              <span className="chip" style={{ height: 20, padding: '0 7px', fontSize: 10.5 }}>
                                <Repeat size={10} /> {t.recurrence}
                              </span>
                            )}
                            {t.dueDate && (
                              <span
                                className="tabular"
                                style={{
                                  fontSize: 11,
                                  color: overdue ? 'var(--danger)' : 'var(--text-muted)',
                                  fontWeight: overdue ? 600 : 400,
                                }}
                              >
                                Due {formatShortDate(t.dueDate)}
                              </span>
                            )}
                            {subs.length > 0 && (
                              <span className="tabular" style={{ fontSize: 11, color: 'var(--text-secondary)', display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                                <ListChecks size={11} /> {doneSubs}/{subs.length}
                              </span>
                            )}
                          </div>
                        </div>

                        <div style={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                          <button
                            type="button"
                            className="btn-icon"
                            style={{ width: 28, height: 28 }}
                            onClick={() => setExpandedTaskId(isExpanded ? null : t.id)}
                            title="Subtasks & notes"
                            aria-label="Toggle subtasks"
                          >
                            <ChevronDown size={14} style={{ transform: isExpanded ? 'rotate(180deg)' : 'none', transition: 'transform 180ms' }} />
                          </button>
                          <button
                            type="button"
                            className="btn-icon"
                            style={{ width: 28, height: 28 }}
                            onClick={() => updateTask(t.id, { favorite: !t.favorite })}
                            title={t.favorite ? 'Remove from Favorites' : 'Add to Favorites'}
                            aria-label={t.favorite ? 'Remove from Favorites' : 'Add to Favorites'}
                          >
                            <Heart size={14} fill={t.favorite ? '#B52C69' : 'none'} color={t.favorite ? '#B52C69' : 'var(--text-muted)'} />
                          </button>
                          <button
                            type="button"
                            className="btn-icon"
                            style={{ width: 28, height: 28 }}
                            onClick={() => updateTask(t.id, { priority: !t.priority })}
                            aria-label={t.priority ? 'Unstar task' : 'Star task'}
                          >
                            <Star size={14} fill={t.priority ? 'var(--gold)' : 'none'} color={t.priority ? 'var(--gold)' : 'var(--text-muted)'} />
                          </button>
                          <button
                            type="button"
                            className="btn-icon"
                            style={{ width: 28, height: 28 }}
                            onClick={() => onEditItem({ kind: 'task', item: t })}
                            aria-label={`Edit ${t.title}`}
                          >
                            <Pencil size={13} />
                          </button>
                          <button
                            type="button"
                            className="btn-icon"
                            style={{ width: 28, height: 28 }}
                            onClick={() => deleteTask(t.id)}
                            aria-label={`Delete ${t.title}`}
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </div>

                      {isExpanded && (
                        <div className="planner-subtasks-panel">
                          {t.notes && (
                            <p style={{ fontSize: 12.5, color: 'var(--text-secondary)', marginBottom: 8, overflowWrap: 'anywhere' }}>{t.notes}</p>
                          )}
                          {subs.map((st) => (
                            <div key={st.id} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '3px 0', minWidth: 0 }}>
                              <input
                                type="checkbox"
                                checked={st.done}
                                onChange={() => handleToggleSubtask(t, st.id)}
                              />
                              <span style={{ flex: 1, minWidth: 0, overflowWrap: 'anywhere', fontSize: 13, textDecoration: st.done ? 'line-through' : 'none', color: st.done ? 'var(--text-muted)' : 'var(--text)' }}>
                                {st.title}
                              </span>
                              <button
                                type="button"
                                className="btn-icon"
                                style={{ width: 22, height: 22 }}
                                onClick={() => handleRemoveSubtask(t, st.id)}
                                aria-label={`Delete subtask ${st.title}`}
                              >
                                <Trash2 size={11} />
                              </button>
                            </div>
                          ))}
                          <form onSubmit={(e) => handleAddSubtask(t, e)} style={{ display: 'flex', gap: 6, marginTop: 6 }}>
                            <input
                              type="text"
                              className="input"
                              style={{ padding: '5px 10px', fontSize: 12.5 }}
                              placeholder="Add subtask..."
                              value={subtaskDrafts[t.id] || ''}
                              onChange={(e) => setSubtaskDrafts((prev) => ({ ...prev, [t.id]: e.target.value }))}
                            />
                            <button type="submit" className="btn btn-secondary btn-sm" style={{ height: 30 }}>Add</button>
                          </form>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>

        {/* Mood, Water, Habits, Brain Dump & Reflection Column */}
        <div className="daily-col-notes" style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-grid)' }}>
          <section className="card" aria-label="Mood check-in">
            <h2 style={{ fontSize: 23, color: 'var(--burgundy)', marginBottom: 12 }}>Mood</h2>
            <div className="mood-row">
              {MOOD_OPTIONS.map((m) => {
                const active = noteRecord.mood === m.value;
                return (
                  <button
                    key={m.value}
                    type="button"
                    className={`mood-dot-btn ${active ? 'active' : ''}`}
                    onClick={() => updateDailyNote(selectedDate, { mood: active ? null : m.value })}
                    aria-pressed={active}
                  >
                    <span className="mood-circle" style={{ background: m.color }} />
                    <span style={{ fontSize: 11, color: active ? 'var(--deep-wine)' : 'var(--text-secondary)', fontWeight: active ? 600 : 400 }}>
                      {m.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          <section className="card" aria-label="Water tracker">
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
              <h2 style={{ fontSize: 23, color: 'var(--burgundy)' }}>Water</h2>
              <span className="tabular" style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
                {currentWater} / {waterGoal} glasses
              </span>
            </div>
            <div className="water-grid" style={{ gridTemplateColumns: `repeat(${Math.min(waterGoal, 8)}, minmax(0, 1fr))` }}>
              {Array.from({ length: waterGoal }, (_, idx) => {
                const filled = idx < currentWater;
                return (
                  <button
                    key={idx}
                    type="button"
                    className={`water-glass ${filled ? 'filled' : ''}`}
                    onClick={() => pourWater(selectedDate, filled && idx === currentWater - 1 ? -1 : idx + 1 - currentWater)}
                    aria-label={`${idx + 1} ${idx === 0 ? 'glass' : 'glasses'}`}
                  />
                );
              })}
            </div>
          </section>

          <section className="card" aria-label="Daily habits">
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
              <h2 style={{ fontSize: 23, color: 'var(--burgundy)' }}>Habits</h2>
              <button type="button" className="btn-icon" onClick={() => onOpenQuickAdd('habit', selectedDate)} aria-label="Add habit">
                <Plus size={16} />
              </button>
            </div>
            {habits.length === 0 ? (
              <p style={{ fontSize: 13.5, color: 'var(--text-secondary)' }}>No habits yet.</p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                {habits.map((h) => {
                  const done = isHabitDoneOnDate(habitLogs, selectedDate, h.id);
                  return (
                    <div key={h.id} className="task-row" style={{ padding: '7px 6px' }}>
                      <button
                        type="button"
                        className={`check-circle ${done ? 'checked' : ''}`}
                        onClick={() => toggleHabitCompletion(h.id, selectedDate)}
                        aria-label={done ? `Undo ${h.title}` : `Complete ${h.title}`}
                      >
                        {done && <Check size={13} strokeWidth={2.5} />}
                      </button>
                      <span className={`task-row-title ${done ? 'done' : ''}`}>{h.title}</span>
                      <span style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>+5 XP</span>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          <section className="card" aria-label="Brain dump and notes">
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
              <h2 style={{ fontSize: 23, color: 'var(--burgundy)' }}>Brain dump</h2>
              <span style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                {saveState === 'saving' ? 'Saving...' : 'Saved'}
              </span>
            </div>
            <textarea
              className="textarea"
              style={{ minHeight: 110 }}
              placeholder="Clear your mind — jot ideas, reminders, or quiet notes..."
              value={brainDump}
              onChange={(e) => {
                const v = e.target.value;
                setBrainDump(v);
                scheduleAutosave({ note: v, reflection });
              }}
            />
          </section>
        </div>
      </div>

      {/* End-of-day Reflection (autosaved, editorial 4-card grid matching img2.jpeg!) */}
      <section className="card" aria-label="End-of-day reflection">
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between', gap: 10, marginBottom: 16 }}>
          <div>
            <h2 style={{ fontSize: 28, color: 'var(--burgundy)' }}>End-of-day reflection</h2>
            <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 2 }}>
              Gentle close for {formatLongDayTitle(selectedDate)} · autosaves as you write
            </p>
          </div>
          <span className="chip" style={{ fontSize: 12, color: saveState === 'saving' ? 'var(--gold)' : 'var(--success)' }}>
            {saveState === 'saving' ? 'Saving...' : 'All notes saved'}
          </span>
        </div>

        <div className="grid-2" style={{ gap: 14 }}>
          <div className="field">
            <label className="field-label" htmlFor="ref-wins" style={{ fontFamily: 'var(--font-display)', fontSize: 19, color: 'var(--deep-wine)', letterSpacing: 0 }}>
              What were today's wins?
            </label>
            <textarea
              id="ref-wins"
              className="textarea"
              style={{ minHeight: 82 }}
              placeholder="Big or tiny victories..."
              value={reflection.wins}
              onChange={(e) => handleReflectionChange('wins', e.target.value)}
            />
          </div>
          <div className="field">
            <label className="field-label" htmlFor="ref-drained" style={{ fontFamily: 'var(--font-display)', fontSize: 19, color: 'var(--deep-wine)', letterSpacing: 0 }}>
              What drained you?
            </label>
            <textarea
              id="ref-drained"
              className="textarea"
              style={{ minHeight: 82 }}
              placeholder="Anything heavy to notice and soften..."
              value={reflection.drained}
              onChange={(e) => handleReflectionChange('drained', e.target.value)}
            />
          </div>
          <div className="field">
            <label className="field-label" htmlFor="ref-grateful" style={{ fontFamily: 'var(--font-display)', fontSize: 19, color: 'var(--deep-wine)', letterSpacing: 0 }}>
              What are you grateful for?
            </label>
            <textarea
              id="ref-grateful"
              className="textarea"
              style={{ minHeight: 82 }}
              placeholder="One small good moment..."
              value={reflection.grateful}
              onChange={(e) => handleReflectionChange('grateful', e.target.value)}
            />
          </div>
          <div className="field">
            <label className="field-label" htmlFor="ref-tomorrow" style={{ fontFamily: 'var(--font-display)', fontSize: 19, color: 'var(--deep-wine)', letterSpacing: 0 }}>
              One intention for tomorrow
            </label>
            <textarea
              id="ref-tomorrow"
              className="textarea"
              style={{ minHeight: 82 }}
              placeholder="What matters most next?"
              value={reflection.tomorrow}
              onChange={(e) => handleReflectionChange('tomorrow', e.target.value)}
            />
          </div>
        </div>
      </section>
    </motion.div>
  );
}
