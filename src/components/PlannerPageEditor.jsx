import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Heart, Plus, Star, Trash2, X } from 'lucide-react';
import { EASE_EDITORIAL } from '../utils/motion';
import {
  PAPER_STYLES,
  PLANNER_MONTHS,
  YEARLY_CATEGORIES,
} from '../utils/yearlyCatalog';

export function PlannerPageEditor({
  open,
  pageDef, // { storageKey, isCustom, title, category, paperStyle, monthIndex, year, hint }
  savedData,
  onSave,
  onDelete,
  onClose,
}) {
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('yearly');
  const [paperStyle, setPaperStyle] = useState('lined');
  const [monthIndex, setMonthIndex] = useState(null);
  const [pinned, setPinned] = useState(false);
  const [favorite, setFavorite] = useState(false);
  const [body, setBody] = useState('');
  const [secondaryBody, setSecondaryBody] = useState(''); // Cornell cue / Two-column left
  const [checklist, setChecklist] = useState([]);
  const [checkDraft, setCheckDraft] = useState('');
  const [ledger, setLedger] = useState([]);
  const [ledgerLabel, setLedgerLabel] = useState('');
  const [ledgerAmt, setLedgerAmt] = useState('');
  const [ledgerType, setLedgerType] = useState('out');
  const [saveState, setSaveState] = useState('saved');
  const timerRef = useRef(null);

  useEffect(() => {
    if (!open || !pageDef) return;
    setTitle(savedData?.title || pageDef.title || '');
    setCategory(savedData?.category || pageDef.category || 'yearly');
    setPaperStyle(savedData?.paperStyle || pageDef.paperStyle || 'lined');
    setMonthIndex(
      savedData?.monthIndex !== undefined
        ? savedData.monthIndex
        : pageDef.monthIndex !== undefined
          ? pageDef.monthIndex
          : null
    );
    setPinned(Boolean(savedData?.pinned));
    setFavorite(Boolean(savedData?.favorite));
    setBody(savedData?.body || '');
    setSecondaryBody(savedData?.secondaryBody || '');
    setChecklist(Array.isArray(savedData?.checklist) ? savedData.checklist : []);
    setLedger(Array.isArray(savedData?.ledger) ? savedData.ledger : []);
    setCheckDraft('');
    setLedgerLabel('');
    setLedgerAmt('');
    setSaveState('saved');
    // Reset cleanly when opening a new page
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, pageDef?.storageKey]);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  useEffect(() => () => {
    if (timerRef.current) clearTimeout(timerRef.current);
  }, []);

  const persist = (overrides = {}, immediate = false) => {
    if (!pageDef) return;
    const payload = {
      title: (overrides.title !== undefined ? overrides.title : title).trim() || pageDef.title || 'Untitled page',
      category: overrides.category !== undefined ? overrides.category : category,
      paperStyle: overrides.paperStyle !== undefined ? overrides.paperStyle : paperStyle,
      monthIndex: overrides.monthIndex !== undefined ? overrides.monthIndex : monthIndex,
      year: pageDef.year,
      isCustom: Boolean(pageDef.isCustom),
      pinned: overrides.pinned !== undefined ? overrides.pinned : pinned,
      favorite: overrides.favorite !== undefined ? overrides.favorite : favorite,
      body: overrides.body !== undefined ? overrides.body : body,
      secondaryBody: overrides.secondaryBody !== undefined ? overrides.secondaryBody : secondaryBody,
      checklist: overrides.checklist !== undefined ? overrides.checklist : checklist,
      ledger: overrides.ledger !== undefined ? overrides.ledger : ledger,
    };

    if (immediate) {
      if (timerRef.current) clearTimeout(timerRef.current);
      onSave(pageDef.storageKey, payload);
      setSaveState('saved');
      return;
    }

    setSaveState('saving');
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      onSave(pageDef.storageKey, payload);
      setSaveState('saved');
    }, 420);
  };

  const addChecklistItem = (e) => {
    e.preventDefault();
    const clean = checkDraft.trim();
    if (!clean) return;
    const next = [...checklist, { id: `ci_${Date.now()}`, title: clean, done: false }];
    setChecklist(next);
    setCheckDraft('');
    persist({ checklist: next }, true);
  };

  const addLedgerRow = (e) => {
    e.preventDefault();
    const cleanLabel = ledgerLabel.trim();
    const num = Number(ledgerAmt);
    if (!cleanLabel || !Number.isFinite(num) || num <= 0) return;
    const next = [
      { id: `lg_${Date.now()}`, label: cleanLabel, amount: Math.round(num * 100) / 100, type: ledgerType, date: new Date().toISOString().slice(0, 10) },
      ...ledger,
    ];
    setLedger(next);
    setLedgerLabel('');
    setLedgerAmt('');
    persist({ ledger: next }, true);
  };

  const totalIn = ledger.filter((r) => r.type === 'in').reduce((s, r) => s + Number(r.amount || 0), 0);
  const totalOut = ledger.filter((r) => r.type === 'out').reduce((s, r) => s + Number(r.amount || 0), 0);

  return (
    <AnimatePresence>
      {open && pageDef && (
        <motion.div
          className="modal-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
        >
          <motion.div
            className="modal-card planner-editor-modal"
            role="dialog"
            aria-modal="true"
            aria-label={title || pageDef.title}
            initial={{ opacity: 0, scale: 0.96, y: 14 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 10 }}
            transition={{ duration: 0.22, ease: EASE_EDITORIAL }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Editor Header */}
            <div className="planner-editor-head">
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4, flexWrap: 'wrap' }}>
                  <span className="eyebrow">
                    {pageDef.year}
                    {monthIndex !== null && monthIndex !== undefined ? ` · ${PLANNER_MONTHS[monthIndex]?.full}` : ' · Full year'}
                  </span>
                  <span style={{ fontSize: 11.5, color: saveState === 'saving' ? 'var(--gold)' : 'var(--success)', fontWeight: 500 }}>
                    {saveState === 'saving' ? 'Saving...' : 'Autosaved'}
                  </span>
                </div>
                <input
                  type="text"
                  className="planner-editor-title-input"
                  value={title}
                  onChange={(e) => {
                    const v = e.target.value;
                    setTitle(v);
                    persist({ title: v });
                  }}
                  maxLength={160}
                  aria-label="Page title"
                />
                {pageDef.hint && (
                  <p style={{ fontSize: 12.5, color: 'var(--text-secondary)', marginTop: 2 }}>{pageDef.hint}</p>
                )}
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                <button
                  type="button"
                  className="btn-icon"
                  onClick={() => {
                    const next = !favorite;
                    setFavorite(next);
                    persist({ favorite: next }, true);
                  }}
                  title={favorite ? 'Remove from Favorites' : 'Add to Favorites'}
                  aria-label={favorite ? 'Remove from Favorites' : 'Add to Favorites'}
                >
                  <Heart size={16} fill={favorite ? '#B52C69' : 'none'} color={favorite ? '#B52C69' : 'var(--text-secondary)'} />
                </button>
                <button
                  type="button"
                  className="btn-icon"
                  onClick={() => {
                    const next = !pinned;
                    setPinned(next);
                    persist({ pinned: next }, true);
                  }}
                  title={pinned ? 'Unpin page' : 'Pin page'}
                  aria-label={pinned ? 'Unpin page' : 'Pin page'}
                >
                  <Star size={17} fill={pinned ? 'var(--gold)' : 'none'} color={pinned ? 'var(--gold)' : 'var(--text-secondary)'} />
                </button>
                <button type="button" className="btn-icon" onClick={onClose} aria-label="Close page">
                  <X size={20} />
                </button>
              </div>
            </div>

            {/* Paper Controls: Style, Category, Month */}
            <div className="planner-editor-controls">
              <select
                aria-label="Paper style"
                className="select"
                style={{ width: 150, padding: '6px 10px', fontSize: 12.5 }}
                value={paperStyle}
                onChange={(e) => {
                  setPaperStyle(e.target.value);
                  persist({ paperStyle: e.target.value }, true);
                }}
              >
                {PAPER_STYLES.map((ps) => (
                  <option key={ps.id} value={ps.id}>{ps.label}</option>
                ))}
              </select>

              <select
                aria-label="Page category"
                className="select"
                style={{ width: 136, padding: '6px 10px', fontSize: 12.5 }}
                value={category}
                onChange={(e) => {
                  setCategory(e.target.value);
                  persist({ category: e.target.value }, true);
                }}
              >
                {YEARLY_CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>{c.label}</option>
                ))}
              </select>

              <select
                aria-label="Month scope"
                className="select"
                style={{ width: 128, padding: '6px 10px', fontSize: 12.5 }}
                value={monthIndex === null || monthIndex === undefined ? 'all' : String(monthIndex)}
                onChange={(e) => {
                  const next = e.target.value === 'all' ? null : Number(e.target.value);
                  setMonthIndex(next);
                  persist({ monthIndex: next }, true);
                }}
              >
                <option value="all">All year</option>
                {PLANNER_MONTHS.map((m) => (
                  <option key={m.index} value={m.index}>{m.full}</option>
                ))}
              </select>
            </div>

            {/* Real Paper Canvas */}
            <div className={`paper-surface paper-${paperStyle}`}>
              {paperStyle === 'finance' && (
                <div className="paper-finance-wrap">
                  <div className="paper-finance-summary">
                    <div>
                      <span className="eyebrow">In</span>
                      <div className="tabular" style={{ fontSize: 18, fontWeight: 600, color: 'var(--success)' }}>
                        +{totalIn.toLocaleString()}
                      </div>
                    </div>
                    <div>
                      <span className="eyebrow">Out</span>
                      <div className="tabular" style={{ fontSize: 18, fontWeight: 600, color: 'var(--burgundy)' }}>
                        −{totalOut.toLocaleString()}
                      </div>
                    </div>
                    <div>
                      <span className="eyebrow">Net</span>
                      <div className="tabular" style={{ fontSize: 18, fontWeight: 600, color: 'var(--deep-wine)' }}>
                        {(totalIn - totalOut).toLocaleString()}
                      </div>
                    </div>
                  </div>

                  <form onSubmit={addLedgerRow} className="paper-finance-form">
                    <input
                      type="text"
                      className="input"
                      style={{ flex: 1, minWidth: 120, padding: '7px 11px', fontSize: 13 }}
                      placeholder="Entry (e.g. Groceries)"
                      value={ledgerLabel}
                      onChange={(e) => setLedgerLabel(e.target.value)}
                    />
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      className="input"
                      style={{ width: 96, padding: '7px 10px', fontSize: 13 }}
                      placeholder="Amount"
                      value={ledgerAmt}
                      onChange={(e) => setLedgerAmt(e.target.value)}
                    />
                    <select
                      aria-label="Entry type"
                      className="select"
                      style={{ width: 78, padding: '7px 8px', fontSize: 12.5 }}
                      value={ledgerType}
                      onChange={(e) => setLedgerType(e.target.value)}
                    >
                      <option value="out">Out</option>
                      <option value="in">In</option>
                    </select>
                    <button type="submit" className="btn btn-primary btn-sm">Add</button>
                  </form>

                  {ledger.length > 0 && (
                    <div className="paper-ledger-list">
                      {ledger.map((row) => (
                        <div key={row.id} className="paper-ledger-row">
                          <span style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis' }}>{row.label}</span>
                          <span className="tabular" style={{ fontWeight: 600, color: row.type === 'in' ? 'var(--success)' : 'var(--burgundy)' }}>
                            {row.type === 'in' ? '+' : '−'}{Number(row.amount).toLocaleString()}
                          </span>
                          <button
                            type="button"
                            className="btn-icon"
                            style={{ width: 24, height: 24 }}
                            onClick={() => {
                              const next = ledger.filter((x) => x.id !== row.id);
                              setLedger(next);
                              persist({ ledger: next }, true);
                            }}
                            aria-label={`Delete ${row.label}`}
                          >
                            <X size={12} />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {paperStyle === 'checklist' && (
                <div style={{ marginBottom: 14 }}>
                  <form onSubmit={addChecklistItem} style={{ display: 'flex', gap: 8, marginBottom: 10 }}>
                    <input
                      type="text"
                      className="input"
                      style={{ padding: '7px 12px', fontSize: 13 }}
                      placeholder="Add checklist item..."
                      value={checkDraft}
                      onChange={(e) => setCheckDraft(e.target.value)}
                    />
                    <button type="submit" className="btn btn-secondary btn-sm">
                      <Plus size={14} /> Add
                    </button>
                  </form>
                  {checklist.map((item) => (
                    <div key={item.id} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '5px 0', borderBottom: '1px solid var(--border)' }}>
                      <input
                        type="checkbox"
                        checked={item.done}
                        onChange={() => {
                          const next = checklist.map((x) => (x.id === item.id ? { ...x, done: !x.done } : x));
                          setChecklist(next);
                          persist({ checklist: next }, true);
                        }}
                      />
                      <span style={{ flex: 1, fontSize: 14, textDecoration: item.done ? 'line-through' : 'none', color: item.done ? 'var(--text-muted)' : 'var(--text)' }}>
                        {item.title}
                      </span>
                      <button
                        type="button"
                        className="btn-icon"
                        style={{ width: 24, height: 24 }}
                        onClick={() => {
                          const next = checklist.filter((x) => x.id !== item.id);
                          setChecklist(next);
                          persist({ checklist: next }, true);
                        }}
                        aria-label={`Remove ${item.title}`}
                      >
                        <X size={12} />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {paperStyle === 'cornell' || paperStyle === 'two-col' ? (
                <div className={`paper-split ${paperStyle}`}>
                  <textarea
                    className="paper-textarea"
                    placeholder={paperStyle === 'cornell' ? 'Cues & questions...' : 'Left column...'}
                    value={secondaryBody}
                    onChange={(e) => {
                      const v = e.target.value;
                      setSecondaryBody(v);
                      persist({ secondaryBody: v });
                    }}
                  />
                  <textarea
                    className="paper-textarea"
                    placeholder={paperStyle === 'cornell' ? 'Main notes & takeaways...' : 'Right column...'}
                    value={body}
                    onChange={(e) => {
                      const v = e.target.value;
                      setBody(v);
                      persist({ body: v });
                    }}
                  />
                </div>
              ) : (
                <textarea
                  className="paper-textarea"
                  placeholder={
                    paperStyle === 'meal'
                      ? 'Breakfast:\nLunch:\nDinner:\nHydration & notes:'
                      : paperStyle === 'reflection'
                        ? 'What went well:\nWhat I learned:\nWhat I want to carry forward:'
                        : paperStyle === 'schedule'
                          ? 'Morning:\nAfternoon:\nEvening:'
                          : 'Write freely on this page...'
                  }
                  value={body}
                  onChange={(e) => {
                    const v = e.target.value;
                    setBody(v);
                    persist({ body: v });
                  }}
                />
              )}
            </div>

            <div className="modal-footer" style={{ justifyContent: 'space-between', marginTop: 14 }}>
              <button
                type="button"
                className="btn btn-danger btn-sm"
                onClick={() => {
                  onDelete?.(pageDef.storageKey, pageDef.isCustom);
                  onClose();
                }}
              >
                <Trash2 size={14} />
                {pageDef.isCustom ? 'Delete page' : 'Clear page'}
              </button>
              <button type="button" className="btn btn-primary btn-sm" onClick={onClose}>
                Done
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
