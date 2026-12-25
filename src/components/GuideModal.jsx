import React, { useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Cloud,
  Flame,
  Plus,
  Sprout,
  Trees,
  X,
} from 'lucide-react';

export function GuideModal({ open, onClose }) {
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const tips = [
    {
      icon: Plus,
      title: 'Smart quick add',
      body: 'Type natural phrases in the Home bar like "Dentist Fri 15:00" or "Buy matcha tomorrow" and Q Planner creates an event or task automatically.',
    },
    {
      icon: Flame,
      title: 'Real XP & streaks',
      body: 'Earn +10 XP for every completed task and +5 XP for every habit kept. Undoing removes its XP immediately. Streaks count consecutive active days.',
    },
    {
      icon: Trees,
      title: '2027 3D 365-day tree',
      body: 'Drag to orbit the interactive tree. Past days with a completion grow green, missed past days show red, today glows gold/burgundy, and future days stay neutral.',
    },
    {
      icon: Cloud,
      title: 'Offline-first sync',
      body: 'All changes save immediately on your device via IndexedDB and sync across devices when signed in with Google on Firebase Spark (free plan).',
    },
    {
      icon: Sprout,
      title: 'Installed & ready for Version 1',
      body: 'Use the Install button in the header to add Q Planner to your phone or laptop home screen. Notes, Goals, Focus, Finance, and Favorites are all live — tap the heart on any task, note, planner page, or book to collect it in Favorites.',
    },
  ];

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
            style={{ maxWidth: 540 }}
            role="dialog"
            aria-modal="true"
            aria-label="Q Planner guide"
            initial={{ opacity: 0, scale: 0.96, y: 14 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 10 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header">
              <div>
                <div className="eyebrow">Quick guide</div>
                <h2 className="modal-title" style={{ marginTop: 3 }}>Welcome to Q Planner</h2>
              </div>
              <button type="button" className="btn-icon" onClick={onClose} aria-label="Close guide">
                <X size={20} />
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {tips.map((tip) => {
                const Icon = tip.icon;
                return (
                  <div
                    key={tip.title}
                    className="card-soft"
                    style={{ display: 'flex', gap: 14, alignItems: 'flex-start', padding: '14px 16px' }}
                  >
                    <div
                      style={{
                        width: 36,
                        height: 36,
                        borderRadius: 12,
                        background: 'var(--blush)',
                        color: 'var(--burgundy)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0,
                      }}
                    >
                      <Icon size={17} />
                    </div>
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--deep-wine)' }}>
                        {tip.title}
                      </div>
                      <p style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.5, marginTop: 2 }}>
                        {tip.body}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="modal-footer">
              <button type="button" className="btn btn-primary" onClick={onClose}>
                Got it
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
