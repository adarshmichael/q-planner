import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { X } from 'lucide-react';
import { formatLongDayTitle } from '../utils/dateUtils';
import { usePlanner } from '../context/PlannerContext';
import { useToast } from '../context/ToastContext';

export function QuickNoteModal({ open, dateKey, onClose }) {
  const { dailyNotes, updateDailyNote } = usePlanner();
  const { showToast } = useToast();
  const [note, setNote] = useState('');

  useEffect(() => {
    if (!open) return;
    setNote(dailyNotes[dateKey]?.note || '');
  }, [open, dateKey, dailyNotes]);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const handleSave = (e) => {
    e.preventDefault();
    updateDailyNote(dateKey, { note: note.trim() });
    showToast(note.trim() ? 'Note saved to day' : 'Note cleared', { tone: 'success' });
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
            style={{ maxWidth: 460 }}
            role="dialog"
            aria-modal="true"
            aria-label="Daily note"
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 8 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header">
              <div>
                <div className="eyebrow">{formatLongDayTitle(dateKey)}</div>
                <h2 className="modal-title" style={{ marginTop: 2 }}>Daily note</h2>
              </div>
              <button type="button" className="btn-icon" onClick={onClose} aria-label="Close">
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSave} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <textarea
                className="textarea"
                style={{ minHeight: 150 }}
                placeholder="Write a quiet reflection, reminder, or thought for this day..."
                value={note}
                onChange={(e) => setNote(e.target.value)}
                autoFocus
              />
              <div className="modal-footer" style={{ marginTop: 8 }}>
                <button type="button" className="btn btn-secondary" onClick={onClose}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary">
                  Save note
                </button>
              </div>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
