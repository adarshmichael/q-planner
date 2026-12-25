import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Trash2, X } from 'lucide-react';
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES } from '../utils/financeUtils';
import { EASE_EDITORIAL } from '../utils/motion';

export function FinanceEditModal({ open, entry = null, onSave, onDelete, onClose }) {
  const [type, setType] = useState('expense');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState('food');
  const [date, setDate] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open || !entry) return;
    setError('');
    setType(entry.type === 'income' ? 'income' : 'expense');
    setAmount(String(entry.amount ?? ''));
    setCategory(entry.category || (entry.type === 'income' ? 'salary' : 'food'));
    setDate(entry.date || '');
    setNote(entry.note || '');
  }, [open, entry]);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const categories = type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;

  const handleTypeSwitch = (nextType) => {
    setType(nextType);
    const list = nextType === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
    if (!list.some((c) => c.id === category)) {
      setCategory(list[0].id);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const num = Number(amount);
    if (!Number.isFinite(num) || num <= 0) {
      setError('Enter an amount greater than ₹0.');
      return;
    }
    if (!date) {
      setError('Choose a date.');
      return;
    }
    onSave(entry.id, {
      type,
      amount: num,
      category,
      date,
      note: note.trim(),
    });
    onClose();
  };

  return (
    <AnimatePresence>
      {open && entry && (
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
            aria-label="Edit entry"
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 8 }}
            transition={{ duration: 0.22, ease: EASE_EDITORIAL }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header">
              <div>
                <div className="eyebrow">Private money log</div>
                <h2 className="modal-title" style={{ marginTop: 2 }}>Edit entry</h2>
              </div>
              <button type="button" className="btn-icon" onClick={onClose} aria-label="Close">
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="goals-modal-form" noValidate>
              <div className="goals-seg-row" style={{ gridTemplateColumns: '1fr 1fr' }}>
                <button
                  type="button"
                  className={`goals-seg-btn ${type === 'expense' ? 'active' : ''}`}
                  onClick={() => handleTypeSwitch('expense')}
                >
                  Expense
                </button>
                <button
                  type="button"
                  className={`goals-seg-btn ${type === 'income' ? 'active' : ''}`}
                  onClick={() => handleTypeSwitch('income')}
                >
                  Income
                </button>
              </div>

              <div className="goals-form-row">
                <label className="field">
                  <span className="field-label">Amount (₹)</span>
                  <input
                    type="number"
                    min="0.01"
                    step="0.01"
                    className="input"
                    value={amount}
                    onChange={(e) => {
                      setAmount(e.target.value);
                      if (error) setError('');
                    }}
                    autoFocus
                  />
                </label>

                <label className="field">
                  <span className="field-label">Date</span>
                  <input
                    type="date"
                    className="input"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                  />
                </label>
              </div>

              <label className="field">
                <span className="field-label">Category</span>
                <select
                  className="input"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>{c.label}</option>
                  ))}
                </select>
              </label>

              <label className="field">
                <span className="field-label">Note (optional)</span>
                <input
                  type="text"
                  className="input"
                  placeholder="e.g. Lunch, metro pass, freelance invoice"
                  maxLength={240}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                />
              </label>

              {error && <p className="field-error" role="alert">{error}</p>}

              <div className="modal-footer" style={{ justifyContent: 'space-between' }}>
                <button
                  type="button"
                  className="btn btn-danger btn-sm"
                  onClick={() => {
                    onDelete(entry.id);
                    onClose();
                  }}
                >
                  <Trash2 size={14} /> Delete
                </button>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
                  <button type="submit" className="btn btn-primary">Save</button>
                </div>
              </div>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
