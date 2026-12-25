import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  FileText,
  HardDrive,
  Heart,
  Plus,
  Search,
  Star,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { ConfirmModal } from '../components/ConfirmModal';
import { PlannerPageEditor } from '../components/PlannerPageEditor';
import { usePlanner } from '../context/PlannerContext';
import { useToast } from '../context/ToastContext';
import {
  deleteLocalPdf,
  formatFileSize,
  getLocalPdfBlob,
  listLocalPdfs,
  saveLocalPdf,
} from '../services/pdfStore';
import { getWeekDays, formatWeekRange, formatDayNumber } from '../utils/dateUtils';
import { EASE_EDITORIAL } from '../utils/motion';
import {
  BUILT_IN_PAGES,
  PAPER_STYLES,
  PLANNER_MONTHS,
  YEARLY_CATEGORIES,
  buildPageStorageKey,
  getLinkedPagesCount,
} from '../utils/yearlyCatalog';

export function YearlyPlannerPage({ onNavigate }) {
  const {
    tasks,
    events,
    habitLogs,
    plannerPages,
    settings,
    todayKey,
    savePlannerPage,
    deletePlannerPage,
  } = usePlanner();
  const { showToast } = useToast();

  const [year, setYear] = useState(2027);
  const [selectedMonth, setSelectedMonth] = useState(null); // null = all months, or 0..11
  const [searchQuery, setSearchQuery] = useState('');
  const [chooseDateOpen, setChooseDateOpen] = useState(false);
  const [dateJump, setDateJump] = useState(todayKey);
  const [activeEditor, setActiveEditor] = useState(null);

  // Local-only PDF notebooks stored in IndexedDB
  const [localPdfs, setLocalPdfs] = useState([]);
  const [pdfViewer, setPdfViewer] = useState(null); // { meta, url }
  const [deletePdfTarget, setDeletePdfTarget] = useState(null);
  const [importingPdf, setImportingPdf] = useState(false);
  const fileInputRef = useRef(null);
  const indexSectionRef = useRef(null);

  useEffect(() => {
    listLocalPdfs()
      .then((rows) => setLocalPdfs(rows))
      .catch(() => setLocalPdfs([]));
  }, []);

  useEffect(() => () => {
    if (pdfViewer?.url) URL.revokeObjectURL(pdfViewer.url);
  }, [pdfViewer]);

  // Custom user pages stored in plannerPages (for current year)
  const customPages = useMemo(
    () =>
      Object.values(plannerPages || {}).filter(
        (p) => p && p.isCustom && Number(p.year) === year
      ),
    [plannerPages, year]
  );

  const linkedPagesCount = useMemo(() => getLinkedPagesCount(customPages), [customPages]);

  // Real monthly Finance "out" summary badge (mirrors "₹162.49 out" in img3.jpeg!)
  const monthlyFinanceOut = useMemo(() => {
    const mIdx = selectedMonth !== null ? selectedMonth : Number(todayKey.slice(5, 7)) - 1;
    const key = buildPageStorageKey('fin_monthly', year, mIdx);
    const ledger = plannerPages?.[key]?.ledger;
    if (!Array.isArray(ledger) || !ledger.length) return 0;
    return ledger.filter((r) => r.type === 'out').reduce((sum, r) => sum + Number(r.amount || 0), 0);
  }, [plannerPages, selectedMonth, year, todayKey]);

  // Real counts for selected month summary
  const monthActivity = useMemo(() => {
    if (selectedMonth === null) return null;
    const prefix = `${year}-${String(selectedMonth + 1).padStart(2, '0')}`;
    const taskCount = tasks.filter((t) => (t.date || '').startsWith(prefix)).length;
    const evCount = events.filter((e) => (e.date || '').startsWith(prefix)).length;
    const habitDays = Object.keys(habitLogs || {}).filter((dk) => dk.startsWith(prefix)).length;
    return { taskCount, evCount, habitDays };
  }, [selectedMonth, year, tasks, events, habitLogs]);

  // Combine built-in templates + user custom pages into searchable category buckets
  const categoryLists = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const map = {};
    for (const c of YEARLY_CATEGORIES) map[c.id] = [];

    for (const tpl of BUILT_IN_PAGES) {
      const scopeMonth = tpl.monthScoped ? selectedMonth : null;
      const storageKey = buildPageStorageKey(tpl.id, year, scopeMonth);
      const saved = plannerPages?.[storageKey];
      const displayTitle = saved?.title || tpl.title;
      const catId = saved?.category || tpl.category;
      const bodyPreview = `${saved?.body || ''} ${saved?.secondaryBody || ''}`.toLowerCase();
      if (q) {
        const hit =
          displayTitle.toLowerCase().includes(q) ||
          tpl.hint.toLowerCase().includes(q) ||
          catId.toLowerCase().includes(q) ||
          bodyPreview.includes(q);
        if (!hit) continue;
      }
      if (!map[catId]) map[catId] = [];
      map[catId].push({
        storageKey,
        isCustom: false,
        id: tpl.id,
        title: displayTitle,
        category: catId,
        paperStyle: saved?.paperStyle || tpl.paperStyle,
        hint: tpl.hint,
        monthIndex: scopeMonth,
        year,
        actionRoute: tpl.actionRoute || null,
        pinned: Boolean(saved?.pinned),
        favorite: Boolean(saved?.favorite),
        hasContent: Boolean(saved?.body || saved?.secondaryBody || saved?.checklist?.length || saved?.ledger?.length),
        saved,
      });
    }

    for (const cp of customPages) {
      if (selectedMonth !== null && cp.monthIndex !== null && cp.monthIndex !== undefined && cp.monthIndex !== selectedMonth) {
        continue;
      }
      const catId = cp.category || 'personal';
      if (q) {
        const hit =
          (cp.title || '').toLowerCase().includes(q) ||
          (cp.body || '').toLowerCase().includes(q) ||
          catId.toLowerCase().includes(q);
        if (!hit) continue;
      }
      if (!map[catId]) map[catId] = [];
      map[catId].push({
        storageKey: cp.id,
        isCustom: true,
        id: cp.id,
        title: cp.title,
        category: catId,
        paperStyle: cp.paperStyle || 'lined',
        hint: cp.monthIndex !== null && cp.monthIndex !== undefined ? PLANNER_MONTHS[cp.monthIndex]?.full : `Custom · ${year}`,
        monthIndex: cp.monthIndex ?? null,
        year,
        pinned: Boolean(cp.pinned),
        favorite: Boolean(cp.favorite),
        hasContent: Boolean(cp.body || cp.secondaryBody || cp.checklist?.length || cp.ledger?.length),
        saved: cp,
      });
    }

    // Sort pinned pages first within each category
    for (const k of Object.keys(map)) {
      map[k].sort((a, b) => (a.pinned === b.pinned ? 0 : a.pinned ? -1 : 1));
    }

    return map;
  }, [plannerPages, customPages, year, selectedMonth, searchQuery]);

  const handleOpenPage = (item) => {
    if (item.actionRoute) {
      onNavigate(item.actionRoute, { date: todayKey });
      return;
    }
    setActiveEditor(item);
  };

  const handleCreateCustomPage = () => {
    const id = `page_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const newPage = {
      storageKey: id,
      isCustom: true,
      id,
      title: 'New planner page',
      category: 'personal',
      paperStyle: 'lined',
      hint: selectedMonth !== null ? PLANNER_MONTHS[selectedMonth]?.full : `Custom · ${year}`,
      monthIndex: selectedMonth,
      year,
      pinned: false,
      saved: null,
    };
    setActiveEditor(newPage);
  };

  const handlePdfImport = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setImportingPdf(true);
    try {
      const meta = await saveLocalPdf(file, year);
      setLocalPdfs((prev) => [meta, ...prev]);
      showToast(`Saved "${meta.name}" on this device`, { tone: 'success' });
    } catch (err) {
      showToast(err?.message || 'Could not import PDF', { tone: 'error' });
    } finally {
      setImportingPdf(false);
    }
  };

  const handleOpenPdf = async (meta) => {
    try {
      const blob = await getLocalPdfBlob(meta.id);
      if (!blob) {
        showToast('PDF not found on this device', { tone: 'error' });
        return;
      }
      if (pdfViewer?.url) URL.revokeObjectURL(pdfViewer.url);
      const url = URL.createObjectURL(blob);
      setPdfViewer({ meta, url });
    } catch {
      showToast('Could not open PDF file', { tone: 'error' });
    }
  };

  const handleConfirmDeletePdf = async () => {
    if (!deletePdfTarget) return;
    try {
      await deleteLocalPdf(deletePdfTarget.id);
      setLocalPdfs((prev) => prev.filter((p) => p.id !== deletePdfTarget.id));
      if (pdfViewer?.meta?.id === deletePdfTarget.id) {
        URL.revokeObjectURL(pdfViewer.url);
        setPdfViewer(null);
      }
      showToast('PDF removed from this device');
    } catch {
      showToast('Could not remove PDF', { tone: 'error' });
    } finally {
      setDeletePdfTarget(null);
    }
  };

  const previewWeekDays = getWeekDays(todayKey, settings.weekStartsOn ?? 1);
  const previewMonthLabel = PLANNER_MONTHS[selectedMonth !== null ? selectedMonth : 0].full;

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.28, ease: EASE_EDITORIAL }}
      style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-grid)' }}
    >
      {/* Burgundy Personal Planner Year Banner (matches img3.jpeg!) */}
      <section className="yearly-hero" aria-label={`Personal planner ${year}`}>
        <div className="yearly-hero-stitch" aria-hidden="true" />

        <div className="yearly-hero-left">
          <div className="eyebrow" style={{ color: 'rgba(255,251,252,0.82)' }}>
            Personal planner
          </div>

          <div className="yearly-year-row">
            <button
              type="button"
              className="yearly-arrow-btn"
              onClick={() => setYear((y) => y - 1)}
              aria-label="Previous year"
            >
              <ChevronLeft size={20} />
            </button>
            <h1 className="yearly-year-title tabular">{year}</h1>
            <button
              type="button"
              className="yearly-arrow-btn"
              onClick={() => setYear((y) => y + 1)}
              aria-label="Next year"
            >
              <ChevronRight size={20} />
            </button>
          </div>

          <div className="yearly-hero-meta tabular">
            {linkedPagesCount} linked pages · {PAPER_STYLES.length} paper styles
          </div>

          <div className="yearly-hero-actions">
            <button
              type="button"
              className="btn yearly-btn-light"
              onClick={() => onNavigate('daily', { date: todayKey })}
            >
              Open today
            </button>
            <button
              type="button"
              className="btn yearly-btn-wine"
              onClick={() => setChooseDateOpen((o) => !o)}
            >
              <Calendar size={15} />
              Choose date
            </button>
            <button
              type="button"
              className="btn yearly-btn-wine"
              onClick={() => indexSectionRef.current?.scrollIntoView({ behavior: 'smooth' })}
            >
              Paper index
            </button>
          </div>

          <AnimatePresence>
            {chooseDateOpen && (
              <motion.form
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                className="yearly-date-popover"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (dateJump) onNavigate('daily', { date: dateJump });
                }}
              >
                <input
                  type="date"
                  className="input"
                  style={{ width: 158, padding: '6px 10px', fontSize: 13, background: '#FFFBFC' }}
                  value={dateJump}
                  onChange={(e) => setDateJump(e.target.value)}
                />
                <button type="submit" className="btn yearly-btn-light btn-sm">Open</button>
              </motion.form>
            )}
          </AnimatePresence>
        </div>

        {/* Tilted stack of interactive paper page previews (mirrors img3.jpeg right side!) */}
        <div className="yearly-preview-stack" aria-label="Page previews">
          <button
            type="button"
            className="paper-preview-card preview-back-left"
            onClick={() =>
              handleOpenPage({
                storageKey: buildPageStorageKey('yearly_goals', year, null),
                isCustom: false,
                title: 'Yearly goals',
                category: 'yearly',
                paperStyle: 'checklist',
                monthIndex: null,
                year,
                saved: plannerPages?.[buildPageStorageKey('yearly_goals', year, null)],
              })
            }
          >
            <div className="preview-mini-head">
              <span className="serif" style={{ fontSize: 14, color: 'var(--burgundy)' }}>{year}</span>
              <span className="preview-pill-dot" />
            </div>
            <div className="preview-mini-lines">
              <span /><span /><span /><span /><span />
            </div>
            <span className="preview-mini-cap">Goals</span>
          </button>

          <button
            type="button"
            className="paper-preview-card preview-back-right"
            onClick={() => onNavigate('calendar', { view: 'month', date: `${year}-${String((selectedMonth ?? 0) + 1).padStart(2, '0')}-01` })}
          >
            <div className="preview-mini-head">
              <span className="serif" style={{ fontSize: 14, color: 'var(--burgundy)' }}>{previewMonthLabel} {year}</span>
            </div>
            <div className="preview-mini-grid">
              {Array.from({ length: 12 }, (_, i) => (
                <span key={i} />
              ))}
            </div>
            <span className="preview-mini-cap">Month view</span>
          </button>

          <button
            type="button"
            className="paper-preview-card preview-front"
            onClick={() => onNavigate('calendar', { view: 'week', date: todayKey })}
          >
            <div className="preview-mini-head">
              <span className="serif" style={{ fontSize: 14.5, color: 'var(--burgundy)' }}>
                {formatWeekRange(previewWeekDays)} {year}
              </span>
              <span className="preview-mini-tag">Week</span>
            </div>
            <div className="preview-week-cols">
              {previewWeekDays.slice(0, 6).map((dk) => (
                <span key={dk} className="preview-week-box">
                  <small>{formatDayNumber(dk)}</small>
                </span>
              ))}
            </div>
            <span className="preview-mini-cap">Open week</span>
          </button>
        </div>
      </section>

      {/* PDF Import Strip (local device IndexedDB ONLY — clearly stated!) */}
      <section className="yearly-pdf-band" aria-label="PDF import">
        <div className="yearly-pdf-top">
          <div>
            <h2 style={{ fontSize: 28 }}>Import PDF notebooks</h2>
            <p style={{ fontSize: 13.5, color: 'var(--text-secondary)', marginTop: 3, display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
              <HardDrive size={14} color="var(--burgundy)" />
              Export from Goodnotes or any app as a PDF. <strong>PDFs stay on this device only (IndexedDB)</strong> and are never uploaded to the cloud.
            </p>
          </div>

          <div>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/pdf,.pdf"
              style={{ display: 'none' }}
              onChange={handlePdfImport}
            />
            <button
              type="button"
              className="btn btn-secondary"
              disabled={importingPdf}
              onClick={() => fileInputRef.current?.click()}
            >
              <Upload size={15} />
              {importingPdf ? 'Importing...' : 'Import PDF'}
            </button>
          </div>
        </div>

        {localPdfs.length > 0 && (
          <div className="yearly-pdf-list">
            {localPdfs.map((pdf) => (
              <div key={pdf.id} className="yearly-pdf-chip">
                <FileText size={16} color="var(--burgundy)" style={{ flexShrink: 0 }} />
                <button
                  type="button"
                  onClick={() => handleOpenPdf(pdf)}
                  style={{ flex: 1, minWidth: 0, textAlign: 'left' }}
                >
                  <div style={{ fontSize: 13.5, fontWeight: 500, color: 'var(--deep-wine)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {pdf.name}
                  </div>
                  <div style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>
                    {formatFileSize(pdf.size)} · On this device only
                  </div>
                </button>
                <button
                  type="button"
                  className="btn-icon"
                  style={{ width: 28, height: 28 }}
                  onClick={() => setDeletePdfTarget(pdf)}
                  aria-label={`Remove ${pdf.name}`}
                >
                  <Trash2 size={14} />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Searchable Page Index with Month Bar + 5 Categories */}
      <section ref={indexSectionRef} aria-label="Page index" style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
        <div className="yearly-index-head">
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 12, flexWrap: 'wrap' }}>
            <h2 style={{ fontSize: 30 }}>Page index</h2>
            {selectedMonth !== null && monthActivity && (
              <span className="chip chip-blush tabular" style={{ fontSize: 12 }}>
                {PLANNER_MONTHS[selectedMonth].full} {year}: {monthActivity.taskCount} tasks · {monthActivity.evCount} events · {monthActivity.habitDays} habit days
              </span>
            )}
          </div>

          <div className="yearly-index-tools">
            <div style={{ position: 'relative', flex: 1, minWidth: 200 }}>
              <Search
                size={15}
                style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)', pointerEvents: 'none' }}
              />
              <input
                type="search"
                className="input"
                style={{ borderRadius: 999, paddingLeft: 38, background: 'var(--card)' }}
                placeholder="Search pages, goals, notes..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>

            <button type="button" className="btn btn-primary btn-sm" style={{ height: 40 }} onClick={handleCreateCustomPage}>
              <Plus size={15} />
              New page
            </button>
          </div>
        </div>

        {/* Jan – Dec Month Ribbon */}
        <div className="yearly-month-ribbon" role="tablist" aria-label="Filter by month">
          <button
            type="button"
            role="tab"
            aria-selected={selectedMonth === null}
            className={`yearly-month-tab ${selectedMonth === null ? 'active' : ''}`}
            onClick={() => setSelectedMonth(null)}
          >
            All
          </button>
          {PLANNER_MONTHS.map((m) => (
            <button
              key={m.index}
              type="button"
              role="tab"
              aria-selected={selectedMonth === m.index}
              className={`yearly-month-tab ${selectedMonth === m.index ? 'active' : ''}`}
              onClick={() => setSelectedMonth(selectedMonth === m.index ? null : m.index)}
            >
              {m.short}
            </button>
          ))}
        </div>

        {/* 5 Editorial Category Columns (Yearly, Finance, Nutrition, Personal, Productivity) */}
        <div className="yearly-categories-grid">
          {YEARLY_CATEGORIES.map((cat) => {
            const rows = categoryLists[cat.id] || [];
            if (searchQuery.trim() && rows.length === 0) return null;
            return (
              <div key={cat.id} className="yearly-cat-col">
                <h3 className="yearly-cat-title">{cat.label}</h3>
                {rows.length === 0 ? (
                  <p style={{ fontSize: 13, color: 'var(--text-muted)', padding: '12px 0' }}>No pages yet.</p>
                ) : (
                  <div className="yearly-cat-list">
                    {rows.map((item) => (
                      <button
                        key={item.storageKey}
                        type="button"
                        className="yearly-page-row"
                        onClick={() => handleOpenPage(item)}
                      >
                        <span className="yearly-page-row-left">
                          {item.pinned && <Star size={12} fill="var(--gold)" color="var(--gold)" style={{ flexShrink: 0 }} />}
                          {item.favorite && <Heart size={12} fill="#B52C69" color="#B52C69" style={{ flexShrink: 0 }} />}
                          <span className="yearly-page-row-title">{item.title}</span>
                          {item.hasContent && <span className="yearly-content-dot" title="Has saved content" />}
                        </span>
                        <span className="yearly-page-row-right">
                          {item.id === 'fin_monthly' && monthlyFinanceOut > 0 && (
                            <span className="tabular" style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                              {monthlyFinanceOut.toLocaleString()} out
                            </span>
                          )}
                          <ChevronRight size={15} color="var(--text-muted)" />
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {searchQuery.trim() && YEARLY_CATEGORIES.every((c) => (categoryLists[c.id] || []).length === 0) && (
          <div className="card empty-state" style={{ padding: 28 }}>
            <div className="empty-state-title">No matching pages</div>
            <p style={{ fontSize: 13.5 }}>Try another search term or create a new custom page.</p>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => setSearchQuery('')}>
              Clear search
            </button>
          </div>
        )}
      </section>

      {/* Page Editor Modal (12 real paper styles + autosave + finance ledger + checklist) */}
      <PlannerPageEditor
        open={Boolean(activeEditor)}
        pageDef={activeEditor}
        savedData={activeEditor ? plannerPages?.[activeEditor.storageKey] : null}
        onSave={savePlannerPage}
        onDelete={(storageKey, isCustom) => {
          if (isCustom) {
            deletePlannerPage(storageKey);
          } else {
            savePlannerPage(storageKey, {
              title: activeEditor?.title || 'Page',
              category: activeEditor?.category || 'yearly',
              paperStyle: activeEditor?.paperStyle || 'lined',
              monthIndex: activeEditor?.monthIndex ?? null,
              year,
              body: '',
              secondaryBody: '',
              checklist: [],
              ledger: [],
            });
            showToast('Page content cleared');
          }
        }}
        onClose={() => setActiveEditor(null)}
      />

      {/* Local PDF Viewer Modal */}
      <AnimatePresence>
        {pdfViewer && (
          <motion.div
            className="modal-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => {
              URL.revokeObjectURL(pdfViewer.url);
              setPdfViewer(null);
            }}
          >
            <motion.div
              className="modal-card pdf-viewer-modal"
              role="dialog"
              aria-modal="true"
              aria-label={pdfViewer.meta.name}
              initial={{ opacity: 0, scale: 0.96, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.97, y: 8 }}
              transition={{ duration: 0.2, ease: EASE_EDITORIAL }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="modal-header" style={{ marginBottom: 10 }}>
                <div style={{ minWidth: 0 }}>
                  <div className="eyebrow">Local device PDF (IndexedDB)</div>
                  <h2 style={{ fontSize: 22, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {pdfViewer.meta.name}
                  </h2>
                </div>
                <div style={{ display: 'flex', gap: 6 }}>
                  <a
                    href={pdfViewer.url}
                    target="_blank"
                    rel="noreferrer"
                    className="btn btn-secondary btn-sm"
                  >
                    <ExternalLink size={14} /> Open tab
                  </a>
                  <button
                    type="button"
                    className="btn-icon"
                    onClick={() => {
                      URL.revokeObjectURL(pdfViewer.url);
                      setPdfViewer(null);
                    }}
                    aria-label="Close PDF viewer"
                  >
                    <X size={20} />
                  </button>
                </div>
              </div>
              <iframe
                title={pdfViewer.meta.name}
                src={pdfViewer.url}
                style={{ width: '100%', height: '68vh', border: '1px solid var(--border)', borderRadius: 14, background: '#FAF6F7' }}
              />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <ConfirmModal
        open={Boolean(deletePdfTarget)}
        title="Remove local PDF?"
        message={`This removes "${deletePdfTarget?.name || ''}" from this device's IndexedDB storage.`}
        confirmLabel="Remove PDF"
        tone="danger"
        onConfirm={handleConfirmDeletePdf}
        onCancel={() => setDeletePdfTarget(null)}
      />
    </motion.div>
  );
}
