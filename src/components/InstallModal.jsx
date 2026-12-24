import React, { useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Download, Share2, Smartphone, X } from 'lucide-react';
import { EASE_EDITORIAL } from '../utils/motion';

export function InstallModal({ open, canPrompt, onInstall, onClose }) {
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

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
            aria-label="Install Q Planner"
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 8 }}
            transition={{ duration: 0.22, ease: EASE_EDITORIAL }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header">
              <div>
                <div className="eyebrow">App install (free PWA)</div>
                <h2 className="modal-title" style={{ marginTop: 2 }}>Install Q Planner</h2>
              </div>
              <button type="button" className="btn-icon" onClick={onClose} aria-label="Close">
                <X size={20} />
              </button>
            </div>

            {canPrompt ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <p style={{ fontSize: 14, color: 'var(--text-secondary)', lineHeight: 1.55 }}>
                  Add Q Planner to your home screen or desktop for full-screen standalone launch and instant offline access.
                </p>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={async () => {
                    await onInstall();
                    onClose();
                  }}
                >
                  <Download size={16} /> Install now
                </button>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div className="card-soft" style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
                  <Smartphone size={18} color="var(--burgundy)" style={{ flexShrink: 0, marginTop: 2 }} />
                  <div style={{ fontSize: 13.5, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                    <strong style={{ color: 'var(--deep-wine)' }}>Android (Chrome):</strong> Tap the menu{' '}
                    <strong>⋮</strong> → <strong>Add to Home screen</strong> or <strong>Install app</strong>.
                  </div>
                </div>
                <div className="card-soft" style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
                  <Share2 size={18} color="var(--burgundy)" style={{ flexShrink: 0, marginTop: 2 }} />
                  <div style={{ fontSize: 13.5, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                    <strong style={{ color: 'var(--deep-wine)' }}>iPhone / iPad (Safari):</strong> Tap{' '}
                    <strong>Share</strong> → scroll and choose <strong>Add to Home Screen</strong>.
                  </div>
                </div>
                <div className="card-soft" style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
                  <Download size={18} color="var(--burgundy)" style={{ flexShrink: 0, marginTop: 2 }} />
                  <div style={{ fontSize: 13.5, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                    <strong style={{ color: 'var(--deep-wine)' }}>Windows / Laptop (Chrome or Edge):</strong> Click the
                    install icon in the right side of the address bar.
                  </div>
                </div>
              </div>
            )}

            <div className="modal-footer">
              <button type="button" className="btn btn-secondary btn-sm" onClick={onClose}>
                Close
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
