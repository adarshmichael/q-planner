import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, Plus, Trash2, X } from 'lucide-react';
import { CATEGORIES } from '../utils/categories';
import { GOAL_SCOPES } from '../utils/goalsUtils';
import { EASE_EDITORIAL } from '../utils/motion';

function makeLocalMsId() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return `ms_${crypto.randomUUID().slice(0, 8)}`;
  }
  return `ms_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
}

export function GoalModal({ open, editing = null, defaultScope = 'yearly', onSave, onDelete, onClose }) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [scope, setScope] = useState(defaultScope);
  const [category, setCategory] = useState('blush');
  const [targetDate, setTargetDate] = useState('');
  const [progressMode, setProgressMode] = useState('milestones');
  const [manualProgress, setManualProgress] = useState(0);
  const [milestones, setMilestones] = useState([]);
  const [msTitle, setMsTitle] = useState('');
  const [msDate, setMsDate] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    setMsTitle('');
    setMsDate('');
    if (editing) {
      setTitle(editing.title || '');
      setDescription(editing.description || '');
      setScope(editing.scope || 'yearly');
      setCategory(editing.category || 'blush');
      setTargetDate(editing.targetDate || '');
      setProgressMode(editing.progressMode === 'manual' ? 'manual' : 'milestones');
      setManualProgress(Number(editing.manualProgress) || 0);
      setMilestones(Array.isArray(editing.milestones) ? editing.milestones.map((m) => ({ ...m })) : []);
    } else {
      setTitle('');
      setDescription('');
      setScope(defaultScope === 'all' ? 'yearly' : defaultScope);
      setCategory('blush');
      setTargetDate('');
      setProgressMode('milestones');
      setManualProgress(0);
      setMilestones([]);
    }
  }, [open, editing, defaultScope]);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const handleAddMilestone = () => {
    const clean = msTitle.trim();
    if (!clean) return;
    setMilestones((prev) => [
      ...prev,
      { id: makeLocalMsId(), title: clean.slice(0, 140), done: false, targetDate: msDate || '' },
    ]);
    setMsTitle('');
    setMsDate('');
  };

  const handleToggleMs = (id) => {
    setMilestones((prev) => prev.map((m) => (m.id === id ? { ...m, done: !m.done } : m)));
  };

  const handleRemoveMs = (id) => {
    setMilestones((prev) => prev.filter((m) => m.id !== id));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const cleanTitle = title.trim();
    if (!cleanTitle) {
      setError('Please enter a goal title.');
      return;
    }

    const pendingMs = msTitle.trim()
      ? [...milestones, { id: makeLocalMsId(), title: msTitle.trim().slice(0, 140), done: false, targetDate: msDate || '' }]
      : milestones;

    const effectiveMode = progressMode === 'manual' ? 'manual' : 'milestones';
    const allDoneByMs = effectiveMode === 'milestones' && pendingMs.length > 0 && pendingMs.every((m) => m.done);
    const doneByManual = effectiveMode === 'manual' && manualProgress >= 100;

    onSave({
      title: cleanTitle.slice(0, 180),
      description: description.trim().slice(0, 600),
      scope,
      category,
      targetDate,
      progressMode: effectiveMode,
      manualProgress: Math.max(0, Math.min(100, Math.round(Number(manualProgress) || 0))),
      milestones: pendingMs,
      completed: editing ? (allDoneByMs || doneByManual || (effectiveMode === 'milestones' && pendingMs.length === 0 ? editing.completed : false)) : (allDoneByMs || doneByManual),
    });
    onClose();
  };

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
            className="modal-card goals-modal-card"
            role="dialog"
            aria-modal="true"
            aria-label={editing ? 'Edit goal' : 'Create goal'}
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 8 }}
            transition={{ duration: 0.22, ease: EASE_EDITORIAL }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header">
              <div>
                <div className="eyebrow">Intentions &amp; milestones</div>
                <h2 className="modal-title" style={{ marginTop: 2 }}>
                  {editing ? 'Edit goal' : 'New goal'}
                </h2>
              </div>
              <button type="button" className="btn-icon" onClick={onClose} aria-label="Close">
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="goals-modal-form" noValidate>
              {/* Scope Selector */}
              <div className="field">
                <span className="field-label">Horizon</span>
                <div className="goals-seg-row">
                  {GOAL_SCOPES.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      className={`goals-seg-btn ${scope === s.id ? 'active' : ''}`}
                      onClick={() => setScope(s.id)}
                    >
                      {s.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="field">
                <label className="field-label" htmlFor="goal-title">Goal title</label>
                <input
                  id="goal-title"
                  type="text"
                  className={`input ${error && !title.trim() ? 'input-error' : ''}`}
                  placeholder="e.g. Run a half marathon, ship portfolio v2"
                  maxLength={180}
                  value={title}
                  onChange={(e) => {
                    setTitle(e.target.value);
                    if (error) setError('');
                  }}
                  autoFocus
                />
              </div>

              <div className="field">
                <label className="field-label" htmlFor="goal-desc">Why it matters (optional)</label>
                <textarea
                  id="goal-desc"
                  className="textarea"
                  style={{ minHeight: 68 }}
                  placeholder="Add context or what success looks like..."
                  maxLength={600}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
              </div>

              <div className="goals-form-row">
                <div className="field">
                  <label className="field-label" htmlFor="goal-target-date">Target date (optional)</label>
                  <input
                    id="goal-target-date"
                    type="date"
                    className="input"
                    value={targetDate}
                    onChange={(e) => setTargetDate(e.target.value)}
                  />
                </div>

                <div className="field">
                  <span className="field-label">Theme color</span>
                  <div className="goals-cat-dots">
                    {CATEGORIES.map((cat) => (
                      <button
                        key={cat.id}
                        type="button"
                        className={`goals-cat-dot-btn ${category === cat.id ? 'active' : ''}`}
                        style={{ background: cat.bg, borderColor: category === cat.id ? cat.dot : cat.border }}
                        onClick={() => setCategory(cat.id)}
                        title={cat.label}
                        aria-label={cat.label}
                      >
                        <span style={{ background: cat.dot }} />
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Progress Mode */}
              <div className="field">
                <span className="field-label">Progress tracking</span>
                <div className="goals-seg-row" style={{ gridTemplateColumns: '1fr 1fr' }}>
                  <button
                    type="button"
                    className={`goals-seg-btn ${progressMode === 'milestones' ? 'active' : ''}`}
                    onClick={() => setProgressMode('milestones')}
                  >
                    By milestones
                  </button>
                  <button
                    type="button"
                    className={`goals-seg-btn ${progressMode === 'manual' ? 'active' : ''}`}
                    onClick={() => setProgressMode('manual')}
                  >
                    Manual %
                  </button>
                </div>
              </div>

              {progressMode === 'manual' && (
                <div className="field">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <label className="field-label" htmlFor="goal-manual-pct">Current progress</label>
                    <span className="tabular" style={{ fontSize: 13, fontWeight: 600, color: 'var(--burgundy)' }}>
                      {manualProgress}%
                    </span>
                  </div>
                  <input
                    id="goal-manual-pct"
                    type="range"
                    min="0"
                    max="100"
                    step="5"
                    className="goals-range"
                    value={manualProgress}
                    onChange={(e) => setManualProgress(Number(e.target.value))}
                  />
                </div>
              )}

              {/* Milestones List Editor */}
              <div className="field">
                <span className="field-label">Milestones ({milestones.length})</span>
                {milestones.length > 0 && (
                  <div className="goals-modal-ms-list">
                    {milestones.map((m) => (
                      <div key={m.id} className="goals-modal-ms-item">
                        <button
                          type="button"
                          className={`goals-ms-check ${m.done ? 'checked' : ''}`}
                          onClick={() => handleToggleMs(m.id)}
                          aria-label={m.done ? 'Mark milestone incomplete' : 'Mark milestone complete'}
                        >
                          {m.done && <Check size={11} strokeWidth={3} />}
                        </button>
                        <span className={`goals-modal-ms-text ${m.done ? 'done' : ''}`}>
                          {m.title}
                          {m.targetDate && <small> · {m.targetDate}</small>}
                        </span>
                        <button
                          type="button"
                          className="btn-icon"
                          style={{ width: 26, height: 26 }}
                          onClick={() => handleRemoveMs(m.id)}
                          aria-label="Remove milestone"
                        >
                          <X size={13} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                <div className="goals-add-ms-row">
                  <input
                    type="text"
                    className="input"
                    style={{ height: 36, fontSize: 13, flex: 1 }}
                    placeholder="Add a milestone..."
                    maxLength={140}
                    value={msTitle}
                    onChange={(e) => setMsTitle(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddMilestone();
                      }
                    }}
                  />
                  <input
                    type="date"
                    className="input"
                    style={{ height: 36, fontSize: 12.5, width: 140 }}
                    value={msDate}
                    onChange={(e) => setMsDate(e.target.value)}
                    aria-label="Milestone target date"
                  />
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    style={{ height: 36 }}
                    onClick={handleAddMilestone}
                  >
                    <Plus size={14} /> Add
                  </button>
                </div>
              </div>

              {error && <p className="field-error" role="alert">{error}</p>}

              <div className="modal-footer" style={{ justifyContent: editing ? 'space-between' : 'flex-end' }}>
                {editing && (
                  <button
                    type="button"
                    className="btn btn-danger btn-sm"
                    onClick={() => {
                      onDelete(editing.id);
                      onClose();
                    }}
                  >
                    <Trash2 size={15} /> Delete
                  </button>
                )}
                <div style={{ display: 'flex', gap: 8 }}>
                  <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
                  <button type="submit" className="btn btn-primary">
                    {editing ? 'Save goal' : 'Create goal'}
                  </button>
                </div>
              </div>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
