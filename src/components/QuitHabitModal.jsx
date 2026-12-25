import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Trash2, X } from 'lucide-react';
import { getTodayKey } from '../utils/dateUtils';
import { EASE_EDITORIAL } from '../utils/motion';

export function QuitHabitModal({ open, editing = null, onSave, onDelete, onClose }) {
  const [title, setTitle] = useState('');
  const [startDate, setStartDate] = useState(getTodayKey());
  const [reason, setReason] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    if (editing) {
      setTitle(editing.title || '');
      setStartDate(editing.startDate || getTodayKey());
      setReason(editing.reason || '');
      setNotes(editing.notes || '');
    } else {
      setTitle('');
      setStartDate(getTodayKey());
      setReason('');
      setNotes('');
    }
  }, [open, editing]);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const handleSubmit = (e) => {
    e.preventDefault();
    const cleanTitle = title.trim();
    if (!cleanTitle) {
      setError('Please name the habit you would like to let go of.');
      return;
    }
    if (!startDate) {
      setError('Please choose a start date.');
      return;
    }
    onSave({
      title: cleanTitle,
      startDate,
      reason: reason.trim(),
      notes: notes.trim(),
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
            className="modal-card"
            style={{ maxWidth: 480 }}
            role="dialog"
            aria-modal="true"
            aria-label={editing ? 'Edit quit habit' : 'Add quit habit'}
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 8 }}
            transition={{ duration: 0.22, ease: EASE_EDITORIAL }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header">
              <div>
                <div className="eyebrow">Gentle reset</div>
                <h2 className="modal-title" style={{ marginTop: 2 }}>
                  {editing ? 'Edit quit habit' : 'Let go of a habit'}
                </h2>
              </div>
              <button type="button" className="btn-icon" onClick={onClose} aria-label="Close">
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }} noValidate>
              <div className="field">
                <label className="field-label" htmlFor="quit-title">Habit to stop</label>
                <input
                  id="quit-title"
                  type="text"
                  className={`input ${error && !title.trim() ? 'input-error' : ''}`}
                  placeholder="e.g. Late-night scrolling, sugary drinks"
                  value={title}
                  onChange={(e) => {
                    setTitle(e.target.value);
                    if (error) setError('');
                  }}
                  maxLength={140}
                  autoFocus
                />
              </div>

              <div className="field">
                <label className="field-label" htmlFor="quit-start">Start date</label>
                <input
                  id="quit-start"
                  type="date"
                  className="input"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                />
              </div>

              <div className="field">
                <label className="field-label" htmlFor="quit-reason">My reason for quitting</label>
                <textarea
                  id="quit-reason"
                  className="textarea"
                  style={{ minHeight: 82 }}
                  placeholder="I want calmer mornings, deeper sleep, and more presence..."
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  maxLength={400}
                />
              </div>

              <div className="field">
                <label className="field-label" htmlFor="quit-notes">Kind reminders or triggers (optional)</label>
                <textarea
                  id="quit-notes"
                  className="textarea"
                  style={{ minHeight: 62 }}
                  placeholder="What helps when an urge shows up?"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  maxLength={600}
                />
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
                    {editing ? 'Save changes' : 'Start tracking'}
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
