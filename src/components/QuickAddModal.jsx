import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Plus, Star, Trash2, X } from 'lucide-react';
import { CATEGORIES, HABIT_ICON_KEYS, HABIT_PRESETS } from '../utils/categories';
import { getTodayKey } from '../utils/dateUtils';
import { PRIORITY_LEVELS, RECURRENCE_OPTIONS } from '../utils/schemas';
import { HabitIcon } from './HabitIcon';
import { usePlanner } from '../context/PlannerContext';
import { useToast } from '../context/ToastContext';

const DURATION_OPTIONS = [15, 30, 45, 60, 90, 120];

export function QuickAddModal({ open, initialMode = 'task', initialDate = null, initialTime = '', editing = null, onClose }) {
  const {
    addTask,
    updateTask,
    deleteTask,
    addEvent,
    updateEvent,
    deleteEvent,
    addHabit,
    updateHabit,
    deleteHabit,
  } = usePlanner();
  const { showToast } = useToast();

  const [mode, setMode] = useState(initialMode);
  const [title, setTitle] = useState('');
  const [date, setDate] = useState(initialDate || getTodayKey());
  const [dueDate, setDueDate] = useState(initialDate || getTodayKey());
  const [startTime, setStartTime] = useState('10:00');
  const [scheduledTime, setScheduledTime] = useState('');
  const [durationMin, setDurationMin] = useState(60);
  const [location, setLocation] = useState('');
  const [notes, setNotes] = useState('');
  const [category, setCategory] = useState('blush');
  const [priority, setPriority] = useState(false);
  const [priorityLevel, setPriorityLevel] = useState('medium');
  const [recurrence, setRecurrence] = useState('none');
  const [subtasks, setSubtasks] = useState([]);
  const [subDraft, setSubDraft] = useState('');

  // Habit fields
  const [preset, setPreset] = useState('custom');
  const [icon, setIcon] = useState('sparkles');
  const [targetCount, setTargetCount] = useState(1);
  const [unit, setUnit] = useState('');
  const [targetLabel, setTargetLabel] = useState('Daily');
  const [frequency, setFrequency] = useState('daily');
  const [weeklyTarget, setWeeklyTarget] = useState(5);

  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    setSubDraft('');
    if (editing) {
      const { kind, item } = editing;
      setMode(kind);
      setTitle(item.title || '');
      setDate(item.date || initialDate || getTodayKey());
      setDueDate(item.dueDate || item.date || initialDate || getTodayKey());
      setStartTime(item.startTime || '10:00');
      setScheduledTime(item.scheduledTime || '');
      setDurationMin(item.durationMin || (kind === 'event' ? 60 : 30));
      setLocation(item.location || '');
      setNotes(item.notes || '');
      setCategory(item.category || item.color || 'blush');
      setPriority(Boolean(item.priority));
      setPriorityLevel(item.priorityLevel || (item.priority ? 'high' : 'medium'));
      setRecurrence(item.recurrence || 'none');
      setSubtasks(Array.isArray(item.subtasks) ? item.subtasks : []);
      setPreset(item.preset || 'custom');
      setIcon(item.icon || 'sparkles');
      setTargetCount(Number(item.targetCount) > 0 ? Number(item.targetCount) : 1);
      setUnit(item.unit || '');
      setTargetLabel(item.targetLabel || 'Daily');
      setFrequency(item.frequency === 'weekly' ? 'weekly' : 'daily');
      setWeeklyTarget(Number(item.weeklyTarget) > 0 ? Number(item.weeklyTarget) : 5);
    } else {
      const defDate = initialDate || getTodayKey();
      setMode(initialMode || 'task');
      setTitle('');
      setDate(defDate);
      setDueDate(defDate);
      setStartTime(initialTime || '10:00');
      setScheduledTime(initialTime || '');
      setDurationMin(initialMode === 'event' ? 60 : 30);
      setLocation('');
      setNotes('');
      setCategory('blush');
      setPriority(false);
      setPriorityLevel('medium');
      setRecurrence('none');
      setSubtasks([]);
      setPreset('custom');
      setIcon('sparkles');
      setTargetCount(1);
      setUnit('');
      setTargetLabel('Daily');
      setFrequency('daily');
      setWeeklyTarget(5);
    }
  }, [open, editing, initialMode, initialDate, initialTime]);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const applyPreset = (p) => {
    setPreset(p.id);
    setTitle(p.title);
    setCategory(p.color);
    setIcon(p.icon);
    setTargetCount(p.targetCount);
    setUnit(p.unit);
    setTargetLabel(p.targetLabel);
    setFrequency(p.frequency || 'daily');
    setError('');
  };

  const addSubtaskItem = () => {
    const clean = subDraft.trim();
    if (!clean) return;
    setSubtasks((prev) => [...prev, { id: `sub_${Date.now()}_${prev.length}`, title: clean, done: false }]);
    setSubDraft('');
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const cleanTitle = title.trim();
    if (!cleanTitle) {
      setError(`Please enter a ${mode} name.`);
      return;
    }

    if (mode === 'event') {
      if (!date) {
        setError('Please pick a date.');
        return;
      }
      if (!startTime) {
        setError('Please pick a start time.');
        return;
      }
      const dur = Number(durationMin);
      if (!dur || dur < 5 || dur > 720) {
        setError('Duration should be between 5 and 720 minutes.');
        return;
      }
      if (editing?.kind === 'event') {
        updateEvent(editing.item.id, { title: cleanTitle, date, startTime, durationMin: dur, location, notes, category });
        showToast('Event updated', { tone: 'success' });
      } else {
        addEvent({ title: cleanTitle, date, startTime, durationMin: dur, location, notes, category });
        showToast('Event added to calendar', { tone: 'success' });
      }
    } else if (mode === 'habit') {
      const safeCount = Math.max(1, Number(targetCount) || 1);
      const computedLabel = targetLabel.trim() || (unit.trim() ? `${safeCount} ${unit.trim()}` : `${safeCount}x ${frequency}`);
      const payload = {
        title: cleanTitle,
        preset,
        color: category,
        icon,
        targetCount: safeCount,
        unit: unit.trim(),
        targetLabel: computedLabel,
        frequency,
        weeklyTarget: frequency === 'weekly' ? Math.max(1, Math.min(7, Number(weeklyTarget) || 3)) : 7,
        notes,
      };
      if (editing?.kind === 'habit') {
        updateHabit(editing.item.id, payload);
        showToast('Habit updated', { tone: 'success' });
      } else {
        addHabit(payload);
        showToast('Habit created', { tone: 'success' });
      }
    } else {
      const dur = Number(durationMin) || 30;
      const payload = {
        title: cleanTitle,
        date,
        dueDate: dueDate || date,
        scheduledTime,
        durationMin: dur,
        priority,
        priorityLevel,
        recurrence,
        subtasks,
        category,
        notes,
      };
      if (editing?.kind === 'task') {
        updateTask(editing.item.id, payload);
        showToast('Task updated', { tone: 'success' });
      } else {
        addTask(payload);
        showToast('Task added', { tone: 'success' });
      }
    }

    onClose();
  };

  const handleDelete = () => {
    if (!editing) return;
    if (editing.kind === 'task') deleteTask(editing.item.id);
    if (editing.kind === 'event') deleteEvent(editing.item.id);
    if (editing.kind === 'habit') deleteHabit(editing.item.id);
    onClose();
  };

  const modalTitle = editing
    ? `Edit ${editing.kind}`
    : mode === 'event'
      ? 'New event'
      : mode === 'habit'
        ? 'New habit'
        : 'New task';

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="modal-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
        >
          <motion.div
            className="modal-card"
            style={{ maxWidth: 530 }}
            role="dialog"
            aria-modal="true"
            aria-label={modalTitle}
            initial={{ opacity: 0, scale: 0.96, y: 14 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 10 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header">
              <h2 className="modal-title">{modalTitle}</h2>
              <button type="button" className="btn-icon" onClick={onClose} aria-label="Close modal">
                <X size={20} />
              </button>
            </div>

            {!editing && (
              <div className="segmented" style={{ marginBottom: 16 }}>
                {['task', 'event', 'habit'].map((m) => (
                  <button
                    key={m}
                    type="button"
                    className={`segmented-btn ${mode === m ? 'active' : ''}`}
                    onClick={() => {
                      setMode(m);
                      setError('');
                      if (m === 'event' && durationMin === 30) setDurationMin(60);
                    }}
                  >
                    {mode === m && (
                      <motion.span
                        layoutId="quickAddTabBg"
                        className="segmented-bg"
                        transition={{ type: 'spring', stiffness: 450, damping: 34 }}
                      />
                    )}
                    {m.charAt(0).toUpperCase() + m.slice(1)}
                  </button>
                ))}
              </div>
            )}

            <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }} noValidate>
              {/* Quick Habit Presets (only when creating a new habit) */}
              {mode === 'habit' && !editing && (
                <div className="field">
                  <span className="field-label">Quick presets</span>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                    {HABIT_PRESETS.map((p) => {
                      const cat = CATEGORIES.find((c) => c.id === p.color) || CATEGORIES[0];
                      const active = preset === p.id;
                      return (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => applyPreset(p)}
                          className="chip"
                          style={{
                            background: cat.bg,
                            color: cat.ink,
                            borderColor: active ? cat.ink : cat.border,
                            fontWeight: active ? 600 : 500,
                          }}
                        >
                          <HabitIcon name={p.icon} size={13} />
                          {p.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="field">
                <label className="field-label" htmlFor="qa-title">What</label>
                <input
                  id="qa-title"
                  type="text"
                  className={`input ${error && !title.trim() ? 'input-error' : ''}`}
                  placeholder={
                    mode === 'event'
                      ? 'Lunch with Priya'
                      : mode === 'habit'
                        ? 'Drink water'
                        : 'Send the studio proposal'
                  }
                  value={title}
                  onChange={(e) => {
                    setTitle(e.target.value);
                    if (error) setError('');
                  }}
                  maxLength={mode === 'habit' ? 120 : 200}
                  autoFocus
                />
              </div>

              {mode === 'event' && (
                <>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                    <div className="field">
                      <label className="field-label" htmlFor="qa-date">Day</label>
                      <input id="qa-date" type="date" className="input" value={date} onChange={(e) => setDate(e.target.value)} />
                    </div>
                    <div className="field">
                      <label className="field-label" htmlFor="qa-time">Starts</label>
                      <input id="qa-time" type="time" className="input" value={startTime} onChange={(e) => setStartTime(e.target.value)} />
                    </div>
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.3fr', gap: 12 }}>
                    <div className="field">
                      <label className="field-label" htmlFor="qa-duration">Minutes</label>
                      <select id="qa-duration" className="select" value={durationMin} onChange={(e) => setDurationMin(Number(e.target.value))}>
                        {DURATION_OPTIONS.map((m) => (
                          <option key={m} value={m}>{m} min</option>
                        ))}
                      </select>
                    </div>
                    <div className="field">
                      <label className="field-label" htmlFor="qa-location">Place or link</label>
                      <input id="qa-location" type="text" className="input" placeholder="Optional" value={location} onChange={(e) => setLocation(e.target.value)} />
                    </div>
                  </div>
                </>
              )}

              {mode === 'task' && (
                <>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                    <div className="field">
                      <label className="field-label" htmlFor="qa-tdate">Planned day</label>
                      <input id="qa-tdate" type="date" className="input" value={date} onChange={(e) => setDate(e.target.value)} />
                    </div>
                    <div className="field">
                      <label className="field-label" htmlFor="qa-due">Due date</label>
                      <input id="qa-due" type="date" className="input" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
                    </div>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(112px, 1fr))', gap: 10 }}>
                    <div className="field">
                      <label className="field-label" htmlFor="qa-ttime">Start time</label>
                      <input id="qa-ttime" type="time" className="input" value={scheduledTime} onChange={(e) => setScheduledTime(e.target.value)} />
                    </div>
                    <div className="field">
                      <label className="field-label" htmlFor="qa-rec">Repeat</label>
                      <select id="qa-rec" className="select" value={recurrence} onChange={(e) => setRecurrence(e.target.value)}>
                        {RECURRENCE_OPTIONS.map((r) => (
                          <option key={r.id} value={r.id}>{r.label}</option>
                        ))}
                      </select>
                    </div>
                    <div className="field">
                      <label className="field-label" htmlFor="qa-dur">Minutes</label>
                      <select id="qa-dur" className="select" value={durationMin} onChange={(e) => setDurationMin(Number(e.target.value))}>
                        {DURATION_OPTIONS.map((m) => (
                          <option key={m} value={m}>{m} min</option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                      {PRIORITY_LEVELS.map((pl) => {
                        const active = priorityLevel === pl.id;
                        return (
                          <button
                            key={pl.id}
                            type="button"
                            className="chip"
                            onClick={() => {
                              setPriorityLevel(pl.id);
                              if (pl.id === 'high') setPriority(true);
                            }}
                            style={{
                              background: active ? pl.bg : 'var(--card)',
                              color: active ? pl.color : 'var(--text-secondary)',
                              borderColor: active ? pl.color : 'var(--border)',
                              fontWeight: active ? 600 : 500,
                            }}
                          >
                            {pl.label}
                          </button>
                        );
                      })}
                    </div>

                    <button
                      type="button"
                      className={`btn btn-sm ${priority ? 'btn-secondary' : 'btn-outline'}`}
                      onClick={() => setPriority((p) => !p)}
                      style={priority ? { background: 'var(--gold-soft)', borderColor: '#EBD8B2', color: '#8A6518' } : undefined}
                    >
                      <Star size={14} fill={priority ? 'var(--gold)' : 'none'} color={priority ? 'var(--gold)' : 'currentColor'} />
                      Top 3
                    </button>
                  </div>

                  {/* Subtasks builder */}
                  <div className="field">
                    <span className="field-label">Subtasks</span>
                    {subtasks.length > 0 && (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginBottom: 6 }}>
                        {subtasks.map((st) => (
                          <div key={st.id} style={{ display: 'flex', alignItems: 'center', gap: 8, background: 'var(--card-soft)', padding: '6px 10px', borderRadius: 12, border: '1px solid var(--border)' }}>
                            <input
                              type="checkbox"
                              checked={st.done}
                              onChange={() =>
                                setSubtasks((prev) =>
                                  prev.map((x) => (x.id === st.id ? { ...x, done: !x.done } : x))
                                )
                              }
                            />
                            <span style={{ flex: 1, fontSize: 13, textDecoration: st.done ? 'line-through' : 'none', color: st.done ? 'var(--text-muted)' : 'var(--text)' }}>
                              {st.title}
                            </span>
                            <button
                              type="button"
                              className="btn-icon"
                              style={{ width: 24, height: 24 }}
                              onClick={() => setSubtasks((prev) => prev.filter((x) => x.id !== st.id))}
                              aria-label={`Remove ${st.title}`}
                            >
                              <X size={13} />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                    <div style={{ display: 'flex', gap: 8 }}>
                      <input
                        type="text"
                        className="input"
                        style={{ padding: '8px 12px', fontSize: 13 }}
                        placeholder="Add a subtask step..."
                        value={subDraft}
                        onChange={(e) => setSubDraft(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            addSubtaskItem();
                          }
                        }}
                      />
                      <button type="button" className="btn btn-secondary btn-sm" style={{ height: 36 }} onClick={addSubtaskItem}>
                        <Plus size={14} /> Add
                      </button>
                    </div>
                  </div>
                </>
              )}

              {mode === 'habit' && (
                <>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                    <div className="field">
                      <label className="field-label" htmlFor="qa-freq">Frequency</label>
                      <select id="qa-freq" className="select" value={frequency} onChange={(e) => setFrequency(e.target.value)}>
                        <option value="daily">Daily</option>
                        <option value="weekly">Weekly goal</option>
                      </select>
                    </div>
                    {frequency === 'weekly' ? (
                      <div className="field">
                        <label className="field-label" htmlFor="qa-wtarget">Days per week</label>
                        <select id="qa-wtarget" className="select" value={weeklyTarget} onChange={(e) => setWeeklyTarget(Number(e.target.value))}>
                          {[1, 2, 3, 4, 5, 6, 7].map((n) => (
                            <option key={n} value={n}>{n} {n === 1 ? 'day' : 'days'} / week</option>
                          ))}
                        </select>
                      </div>
                    ) : (
                      <div className="field">
                        <label className="field-label" htmlFor="qa-tlabel">Display label</label>
                        <input id="qa-tlabel" type="text" className="input" placeholder="e.g. 8 glasses" value={targetLabel} onChange={(e) => setTargetLabel(e.target.value)} maxLength={40} />
                      </div>
                    )}
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                    <div className="field">
                      <label className="field-label" htmlFor="qa-tcount">Measurable goal</label>
                      <input
                        id="qa-tcount"
                        type="number"
                        min="1"
                        max="1000"
                        className="input"
                        value={targetCount}
                        onChange={(e) => {
                          const v = e.target.value;
                          setTargetCount(v);
                          if (unit) setTargetLabel(`${v} ${unit}`);
                        }}
                      />
                    </div>
                    <div className="field">
                      <label className="field-label" htmlFor="qa-unit">Unit</label>
                      <input
                        id="qa-unit"
                        type="text"
                        className="input"
                        placeholder="glasses, min, pages, h..."
                        value={unit}
                        onChange={(e) => {
                          const u = e.target.value;
                          setUnit(u);
                          if (targetCount) setTargetLabel(u.trim() ? `${targetCount} ${u.trim()}` : 'Daily');
                        }}
                        maxLength={20}
                      />
                    </div>
                  </div>

                  <div className="field">
                    <span className="field-label">Icon</span>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                      {HABIT_ICON_KEYS.map((ic) => {
                        const active = icon === ic.id;
                        return (
                          <button
                            key={ic.id}
                            type="button"
                            onClick={() => setIcon(ic.id)}
                            title={ic.label}
                            aria-label={ic.label}
                            style={{
                              width: 38,
                              height: 38,
                              borderRadius: 12,
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              background: active ? 'var(--deep-wine)' : 'var(--bg-secondary)',
                              color: active ? '#FFFBFC' : 'var(--text-secondary)',
                              border: `1px solid ${active ? 'var(--deep-wine)' : 'var(--border)'}`,
                            }}
                          >
                            <HabitIcon name={ic.id} size={17} />
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </>
              )}

              {/* Pastel Category Picker */}
              <div className="field">
                <span className="field-label">{mode === 'habit' ? 'Card pastel' : 'Category'}</span>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                  {CATEGORIES.map((c) => {
                    const active = category === c.id;
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => setCategory(c.id)}
                        className="chip"
                        style={{
                          background: c.bg,
                          color: c.ink,
                          borderColor: active ? c.ink : c.border,
                          boxShadow: active ? `0 0 0 2px ${c.ink}22` : 'none',
                          fontWeight: active ? 600 : 500,
                        }}
                      >
                        <span style={{ width: 7, height: 7, borderRadius: '50%', background: c.dot }} />
                        {c.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="field">
                <label className="field-label" htmlFor="qa-notes">Notes</label>
                <textarea id="qa-notes" className="textarea" style={{ minHeight: 68 }} placeholder="Optional description or context..." value={notes} onChange={(e) => setNotes(e.target.value)} />
              </div>

              {error && <p className="field-error" role="alert">{error}</p>}

              <div className="modal-footer" style={{ justifyContent: editing ? 'space-between' : 'flex-end' }}>
                {editing && (
                  <button type="button" className="btn btn-danger btn-sm" onClick={handleDelete}>
                    <Trash2 size={15} />
                    Delete
                  </button>
                )}
                <div style={{ display: 'flex', gap: 8 }}>
                  <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
                  <button type="submit" className="btn btn-primary">{editing ? 'Save changes' : 'Save'}</button>
                </div>
              </div>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
