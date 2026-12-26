import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowUpRight,
  Calendar,
  CheckSquare,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  ExternalLink,
  FileText,
  HardDrive,
  Heart,
  Plus,
  Search,
  Sprout,
  Star,
  Target,
  Trash2,
  Upload,
  Wallet,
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
import { getCategory } from '../utils/categories';
import {
  formatDayNumber,
  formatShortDate,
  getWeekDays,
} from '../utils/dateUtils';
import { formatINR } from '../utils/financeUtils';
import { computeGoalProgress, getGoalDateMeta } from '../utils/goalsUtils';
import { EASE_EDITORIAL } from '../utils/motion';
import {
  buildKeyDates,
  buildYearHeatmap,
  buildYearMonthlyCards,
  formatWeekRangeWithRealYear,
  getLinkedModuleForTemplate,
  hasSavedPageContent,
} from '../utils/yearGlanceUtils';
import {
  BUILT_IN_PAGES,
  PLANNER_MONTHS,
  YEARLY_CATEGORIES,
  buildPageStorageKey,
} from '../utils/yearlyCatalog';

const HEAT_COLORS = ['#F4E8ED', '#F7CDD9', '#E696B2', '#BE4D80', '#7D204B'];

export function YearlyPlannerPage({ onNavigate }) {
  const {
    tasks,
    events,
    habitLogs,
    focusSessions,
    financeEntries,
    goals,
    plannerPages,
    settings,
    todayKey,
    savePlannerPage,
    deletePlannerPage,
  } = usePlanner();
  const { showToast } = useToast();

  const currentYear = Number(todayKey.slice(0, 4));
  const [year, setYear] = useState(currentYear);
  const [hoveredDay, setHoveredDay] = useState(null);
  const [chooseDateOpen, setChooseDateOpen] = useState(false);
  const [dateJump, setDateJump] = useState(todayKey);

  // Saved pages vs collapsed "More pages" (blank templates)
  const [morePagesOpen, setMorePagesOpen] = useState(false);
  const [selectedMonth, setSelectedMonth] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeEditor, setActiveEditor] = useState(null);

  // Local-only PDF notebooks stored in IndexedDB (never deleted or uploaded!)
  const [localPdfs, setLocalPdfs] = useState([]);
  const [pdfViewer, setPdfViewer] = useState(null);
  const [deletePdfTarget, setDeletePdfTarget] = useState(null);
  const [importingPdf, setImportingPdf] = useState(false);
  const fileInputRef = useRef(null);
  const pagesSectionRef = useRef(null);

  useEffect(() => {
    listLocalPdfs()
      .then((rows) => setLocalPdfs(rows))
      .catch(() => setLocalPdfs([]));
  }, []);

  useEffect(() => () => {
    if (pdfViewer?.url) URL.revokeObjectURL(pdfViewer.url);
  }, [pdfViewer]);

  const weekStartsOn = settings.weekStartsOn ?? 1;

  // Real year-at-a-glance data aggregations
  const heatmap = useMemo(
    () => buildYearHeatmap({ year, tasks, habitLogs, todayKey, weekStartsOn }),
    [year, tasks, habitLogs, todayKey, weekStartsOn]
  );

  const { months: monthCards, totals: yearTotals } = useMemo(
    () => buildYearMonthlyCards({ year, tasks, habitLogs, focusSessions, financeEntries, todayKey }),
    [year, tasks, habitLogs, focusSessions, financeEntries, todayKey]
  );

  const yearlyGoals = useMemo(
    () => goals.filter((g) => g.scope === 'yearly'),
    [goals]
  );

  const keyDates = useMemo(
    () => buildKeyDates({ year, events, goals, todayKey }),
    [year, events, goals, todayKey]
  );

  // Separate SAVED/custom/pinned/favorited pages (always visible) from BLANK built-in templates (inside collapsed "More pages")
  const { savedPagesList, blankTemplateBuckets, blankTemplateCount } = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const saved = [];
    const seenKeys = new Set();
    const buckets = {};
    for (const c of YEARLY_CATEGORIES) buckets[c.id] = [];
    let blankCount = 0;

    // 1. Inspect every built-in template for this year
    for (const tpl of BUILT_IN_PAGES) {
      const scopeMonth = tpl.monthScoped ? selectedMonth : null;
      const storageKey = buildPageStorageKey(tpl.id, year, scopeMonth);
      const savedDoc = plannerPages?.[storageKey];
      const hasContent = hasSavedPageContent(savedDoc);
      const isSpecial = hasContent || Boolean(savedDoc?.pinned) || Boolean(savedDoc?.favorite);
      const linkedModule = getLinkedModuleForTemplate(tpl);
      const item = {
        storageKey,
        isCustom: false,
        id: tpl.id,
        title: savedDoc?.title || tpl.title,
        category: savedDoc?.category || tpl.category,
        paperStyle: savedDoc?.paperStyle || tpl.paperStyle,
        hint: tpl.hint,
        monthIndex: scopeMonth,
        year,
        linkedModule,
        pinned: Boolean(savedDoc?.pinned),
        favorite: Boolean(savedDoc?.favorite),
        hasContent,
        saved: savedDoc,
      };

      if (isSpecial) {
        saved.push(item);
        seenKeys.add(storageKey);
      } else {
        blankCount += 1;
        if (q) {
          const hit =
            item.title.toLowerCase().includes(q) ||
            tpl.hint.toLowerCase().includes(q) ||
            item.category.toLowerCase().includes(q);
          if (!hit) continue;
        }
        if (!buckets[item.category]) buckets[item.category] = [];
        buckets[item.category].push(item);
      }
    }

    // 2. Also surface ANY saved month-scoped built-in pages (e.g. saved Jan food log even when selectedMonth === null)
    for (const [key, doc] of Object.entries(plannerPages || {})) {
      if (!doc || seenKeys.has(key)) continue;
      const docYear = Number(doc.year);
      if (docYear !== year) continue;
      const hasContent = hasSavedPageContent(doc);
      if (doc.isCustom || hasContent || doc.pinned || doc.favorite) {
        const linkedModule = getLinkedModuleForTemplate({
          id: key.split('__')[0],
          category: doc.category,
        });
        saved.push({
          storageKey: key,
          isCustom: Boolean(doc.isCustom),
          id: key,
          title: doc.title || 'Saved page',
          category: doc.category || 'personal',
          paperStyle: doc.paperStyle || 'lined',
          hint: doc.monthIndex !== null && doc.monthIndex !== undefined
            ? `${PLANNER_MONTHS[doc.monthIndex]?.full || ''} ${year}`
            : doc.isCustom ? `Custom · ${year}` : `${year}`,
          monthIndex: doc.monthIndex ?? null,
          year,
          linkedModule,
          pinned: Boolean(doc.pinned),
          favorite: Boolean(doc.favorite),
          hasContent,
          saved: doc,
        });
        seenKeys.add(key);
      }
    }

    saved.sort((a, b) => {
      if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
      if (a.favorite !== b.favorite) return a.favorite ? -1 : 1;
      return String(a.title).localeCompare(String(b.title));
    });

    return { savedPagesList: saved, blankTemplateBuckets: buckets, blankTemplateCount: blankCount };
  }, [plannerPages, year, selectedMonth, searchQuery]);

  const keyDatesPageKey = buildPageStorageKey('yearly_key_dates', year, null);
  const keyDatesSaved = plannerPages?.[keyDatesPageKey];

  const handleOpenKeyDatesSheet = () => {
    setActiveEditor({
      storageKey: keyDatesPageKey,
      isCustom: false,
      id: 'yearly_key_dates',
      title: keyDatesSaved?.title || 'Key dates',
      category: 'yearly',
      paperStyle: keyDatesSaved?.paperStyle || 'lined',
      hint: 'Birthdays, anniversaries, trips & milestones',
      monthIndex: null,
      year,
      saved: keyDatesSaved,
    });
  };

  const handleCreateCustomPage = () => {
    const id = `page_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    setActiveEditor({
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
      favorite: false,
      saved: null,
    });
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

  // Current real week preview — ALWAYS labeled with its true calendar year(s)!
  const previewWeekDays = useMemo(
    () => getWeekDays(todayKey, weekStartsOn),
    [todayKey, weekStartsOn]
  );
  const previewWeekLabel = formatWeekRangeWithRealYear(previewWeekDays);

  const visibleKeyDates = keyDates.upcoming.length > 0 ? keyDates.upcoming.slice(0, 6) : keyDates.past.slice(0, 4);

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.28, ease: EASE_EDITORIAL }}
      style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-grid)' }}
    >
      {/* Burgundy Year-at-a-Glance Hero */}
      <section className="yearly-hero" aria-label={`Year at a glance ${year}`}>
        <div className="yearly-hero-stitch" aria-hidden="true" />

        <div className="yearly-hero-left">
          <div className="eyebrow" style={{ color: 'rgba(255,251,252,0.82)' }}>
            Year at a glance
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
            {heatmap.activeDays} active {heatmap.activeDays === 1 ? 'day' : 'days'} · {yearTotals.tasksDone} tasks done · {yearTotals.focusHours}h focus · {formatINR(yearTotals.spending)} spent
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
            {year !== currentYear && (
              <button
                type="button"
                className="btn yearly-btn-wine"
                onClick={() => setYear(currentYear)}
              >
                Back to {currentYear}
              </button>
            )}
            <button
              type="button"
              className="btn yearly-btn-wine"
              onClick={() => pagesSectionRef.current?.scrollIntoView({ behavior: 'smooth' })}
            >
              Pages &amp; PDFs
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

        {/* Fixed week preview — shows true calendar year(s) of previewWeekDays */}
        <div className="yearly-hero-preview-wrap">
          <button
            type="button"
            className="paper-preview-card yg-week-preview"
            onClick={() => onNavigate('calendar', { view: 'week', date: todayKey })}
          >
            <div className="preview-mini-head">
              <span className="serif tabular" style={{ fontSize: 14.5, color: 'var(--burgundy)' }}>
                {previewWeekLabel}
              </span>
              <span className="preview-mini-tag">This week</span>
            </div>
            <div className="preview-week-cols">
              {previewWeekDays.slice(0, 6).map((dk) => (
                <span key={dk} className={`preview-week-box ${dk === todayKey ? 'is-today' : ''}`}>
                  <small>{formatDayNumber(dk)}</small>
                </span>
              ))}
            </div>
            <span className="preview-mini-cap" style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
              Open week calendar <ArrowUpRight size={11} />
            </span>
          </button>
        </div>
      </section>

      {/* 4 Real Year Summary KPI Cards linked directly to live modules */}
      <section className="yg-kpi-grid" aria-label={`${year} summary`}>
        <button type="button" className="card yg-kpi-card" onClick={() => onNavigate('daily', { date: todayKey })}>
          <span className="yg-kpi-icon" style={{ background: '#FADCE5', color: '#7D204B' }}>
            <CheckSquare size={16} />
          </span>
          <span className="tabular yg-kpi-val">{yearTotals.tasksDone}</span>
          <span className="yg-kpi-sub">Tasks done of {yearTotals.tasksTotal} · Daily</span>
        </button>

        <button type="button" className="card yg-kpi-card" onClick={() => onNavigate('habits')}>
          <span className="yg-kpi-icon" style={{ background: '#DCE9D2', color: '#35572C' }}>
            <Sprout size={16} />
          </span>
          <span className="tabular yg-kpi-val">{yearTotals.habitsKept}</span>
          <span className="yg-kpi-sub">Habits kept in {year} · Habits</span>
        </button>

        <button type="button" className="card yg-kpi-card" onClick={() => onNavigate('focus')}>
          <span className="yg-kpi-icon" style={{ background: '#E8DFF1', color: '#523970' }}>
            <Clock size={16} />
          </span>
          <span className="tabular yg-kpi-val">{yearTotals.focusHours}h</span>
          <span className="yg-kpi-sub">Deep focus time · Focus</span>
        </button>

        <button type="button" className="card yg-kpi-card" onClick={() => onNavigate('finance')}>
          <span className="yg-kpi-icon" style={{ background: '#FBE4D8', color: '#7A3D22' }}>
            <Wallet size={16} />
          </span>
          <span className="tabular yg-kpi-val">{formatINR(yearTotals.spending)}</span>
          <span className="yg-kpi-sub">Total spending · Finance</span>
        </button>
      </section>

      {/* 365-Day Heatmap */}
      <section className="card yg-heatmap-card" aria-label={`${heatmap.totalDays}-day heatmap for ${year}`}>
        <div className="yg-section-head">
          <div>
            <div className="eyebrow">{year} consistency</div>
            <h2 style={{ fontSize: 26, marginTop: 2 }}>{heatmap.totalDays}-day heatmap</h2>
          </div>
          <div className="yg-heatmap-readout tabular">
            {hoveredDay ? (
              <>
                <strong>{formatShortDate(hoveredDay.key)} {year}</strong> · {hoveredDay.tasksDone} {hoveredDay.tasksDone === 1 ? 'task' : 'tasks'} · {hoveredDay.habitsDone} {hoveredDay.habitsDone === 1 ? 'habit' : 'habits'}
              </>
            ) : (
              <span>{heatmap.activeDays} active days · Tap a square to open that day</span>
            )}
          </div>
        </div>

        <div className="yg-heatmap-scroll">
          <div className="yg-heatmap-months" style={{ gridTemplateColumns: `repeat(${heatmap.totalColumns}, 15px)` }}>
            {heatmap.monthLabels.map((ml) => (
              <span
                key={ml.monthIndex}
                className="yg-hm-month-lbl"
                style={{ gridColumnStart: ml.colIndex + 1 }}
              >
                {ml.label}
              </span>
            ))}
          </div>

          <div
            className="yg-heatmap-grid"
            style={{ gridTemplateColumns: `repeat(${heatmap.totalColumns}, 15px)` }}
            onMouseLeave={() => setHoveredDay(null)}
          >
            {heatmap.cells.map((cell) => {
              if (cell.empty) {
                return <span key={cell.key} className="yg-hm-blank" aria-hidden="true" />;
              }
              return (
                <button
                  key={cell.key}
                  type="button"
                  className={`yg-hm-cell ${cell.isToday ? 'today' : ''} ${cell.isFuture ? 'future' : ''}`}
                  style={{ background: HEAT_COLORS[cell.level] }}
                  onMouseEnter={() => setHoveredDay(cell)}
                  onFocus={() => setHoveredDay(cell)}
                  onClick={() => onNavigate('daily', { date: cell.key })}
                  aria-label={`${formatShortDate(cell.key)} ${year}: ${cell.tasksDone} tasks, ${cell.habitsDone} habits`}
                  title={`${formatShortDate(cell.key)} ${year} — ${cell.tasksDone} tasks, ${cell.habitsDone} habits`}
                />
              );
            })}
          </div>
        </div>

        <div className="yg-heatmap-legend">
          <span>Less</span>
          {HEAT_COLORS.map((hex) => (
            <span key={hex} className="yg-hm-swatch" style={{ background: hex }} />
          ))}
          <span>More</span>
        </div>
      </section>

      {/* 12 Month Cards */}
      <section aria-label={`12 months of ${year}`} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div className="yg-section-head">
          <div>
            <div className="eyebrow">Monthly breakdown</div>
            <h2 style={{ fontSize: 28, marginTop: 2 }}>{year} by month</h2>
          </div>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            style={{ color: 'var(--burgundy)' }}
            onClick={() => onNavigate('calendar', { view: 'month', date: `${year}-${todayKey.slice(5, 7)}-01` })}
          >
            Open Calendar <ArrowUpRight size={14} />
          </button>
        </div>

        <div className="yg-months-grid">
          {monthCards.map((m) => (
            <button
              key={m.monthKey}
              type="button"
              className={`card yg-month-card ${m.isCurrentMonth ? 'current' : ''}`}
              onClick={() => onNavigate('calendar', { view: 'month', date: `${m.monthKey}-01` })}
            >
              <div className="yg-month-top">
                <span className="yg-month-name">{m.full}</span>
                {m.isCurrentMonth && <span className="yg-now-pill">Now</span>}
              </div>

              <div className="yg-month-stats tabular">
                <div className="yg-m-stat">
                  <span>Tasks</span>
                  <strong>{m.tasksDone}/{m.tasksTotal}</strong>
                </div>
                <div className="yg-m-stat">
                  <span>Habits</span>
                  <strong>{m.habitsKept}</strong>
                </div>
                <div className="yg-m-stat">
                  <span>Focus</span>
                  <strong>{m.focusHours}h</strong>
                </div>
                <div className="yg-m-stat">
                  <span>Spent</span>
                  <strong>{formatINR(m.spending)}</strong>
                </div>
              </div>

              <div className="yg-month-bar-track">
                <div
                  className="yg-month-bar-fill"
                  style={{ width: `${m.activityPct}%` }}
                />
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Yearly Goals (from Goals module) + Key Dates with Countdowns */}
      <div className="yg-two-col">
        {/* Yearly Goals */}
        <section className="card yg-panel-card" aria-label="Yearly goals">
          <div className="yg-section-head">
            <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
              <Target size={18} color="var(--burgundy)" />
              <h2 style={{ fontSize: 25 }}>Yearly goals</h2>
            </div>
            <button type="button" className="btn btn-ghost btn-sm" style={{ color: 'var(--burgundy)' }} onClick={() => onNavigate('goals')}>
              Open Goals <ArrowUpRight size={14} />
            </button>
          </div>

          {yearlyGoals.length === 0 ? (
            <div className="yg-panel-empty">
              <p>No yearly goals set yet. Goals created with the Yearly horizon in Goals appear right here.</p>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => onNavigate('goals')}>
                Add a yearly goal
              </button>
            </div>
          ) : (
            <div className="yg-goals-list">
              {yearlyGoals.map((g) => {
                const cat = getCategory(g.category);
                const pct = computeGoalProgress(g);
                const dateMeta = getGoalDateMeta(g, todayKey);
                const ms = Array.isArray(g.milestones) ? g.milestones : [];
                const msDone = ms.filter((x) => x.done).length;
                return (
                  <button
                    key={g.id}
                    type="button"
                    className="yg-goal-row"
                    onClick={() => onNavigate('goals')}
                  >
                    <div className="yg-goal-top">
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7, minWidth: 0 }}>
                        <span className="yg-cat-dot" style={{ background: cat.dot }} />
                        <span className={`yg-goal-title ${g.completed ? 'done' : ''}`}>{g.title}</span>
                      </span>
                      <span className="tabular yg-goal-pct">{pct}%</span>
                    </div>
                    <div className="progress-track" style={{ height: 6 }}>
                      <div className="progress-fill" style={{ width: `${pct}%`, background: g.completed ? '#5B8A4E' : cat.dot }} />
                    </div>
                    <div className="yg-goal-meta tabular">
                      <span>{ms.length > 0 ? `${msDone}/${ms.length} milestones` : g.completed ? 'Completed' : 'In progress'}</span>
                      <span>{g.targetDate ? `${formatShortDate(g.targetDate)} · ${dateMeta.label}` : dateMeta.label}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {/* Key Dates with Countdowns */}
        <section className="card yg-panel-card" aria-label={`Key dates for ${year}`}>
          <div className="yg-section-head">
            <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
              <Calendar size={18} color="var(--burgundy)" />
              <h2 style={{ fontSize: 25 }}>Key dates</h2>
            </div>
            <div style={{ display: 'flex', gap: 4 }}>
              <button type="button" className="btn btn-ghost btn-sm" onClick={handleOpenKeyDatesSheet}>
                Notes sheet
              </button>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                style={{ color: 'var(--burgundy)' }}
                onClick={() => onNavigate('calendar', { view: 'month', date: `${year}-${todayKey.slice(5, 7)}-01` })}
              >
                Calendar <ArrowUpRight size={14} />
              </button>
            </div>
          </div>

          {visibleKeyDates.length === 0 ? (
            <div className="yg-panel-empty">
              <p>No dated events or goal targets in {year} yet. Add events in Calendar or set target dates in Goals.</p>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => onNavigate('calendar', { view: 'month', date: `${year}-01-01` })}
              >
                Open {year} calendar
              </button>
            </div>
          ) : (
            <div className="yg-dates-list">
              {visibleKeyDates.map((item) => {
                const cat = getCategory(item.category);
                return (
                  <button
                    key={item.id}
                    type="button"
                    className="yg-date-row"
                    onClick={() =>
                      item.source === 'goal'
                        ? onNavigate('goals')
                        : onNavigate('calendar', { view: 'day', date: item.date })
                    }
                  >
                    <span className="yg-date-badge tabular" style={{ background: cat.bg, color: cat.ink }}>
                      {formatShortDate(item.date)}
                    </span>
                    <div style={{ flex: 1, minWidth: 0, textAlign: 'left' }}>
                      <div className="yg-date-title">{item.title}</div>
                      <div className="yg-date-sub">
                        {item.source === 'goal' ? 'Goal target' : item.location || 'Event'}
                      </div>
                    </div>
                    <span className={`yg-countdown-pill tone-${item.tone} tabular`}>
                      {item.countdownLabel}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {hasSavedPageContent(keyDatesSaved) && (
            <button type="button" className="yg-saved-note-link" onClick={handleOpenKeyDatesSheet}>
              <FileText size={13} />
              View your saved Key dates sheet
            </button>
          )}
        </section>
      </div>

      {/* Saved Pages, Local PDFs & Collapsed "More pages" (Blank Templates) */}
      <div ref={pagesSectionRef} style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-grid)' }}>
        {/* Saved Pages (always shown when you have saved content/custom/pinned/favorite pages — nothing hidden or lost!) */}
        {savedPagesList.length > 0 && (
          <section className="card yg-panel-card" aria-label="Your saved planner pages">
            <div className="yg-section-head">
              <div>
                <div className="eyebrow">Preserved content</div>
                <h2 style={{ fontSize: 25, marginTop: 2 }}>Your saved pages ({savedPagesList.length})</h2>
              </div>
              <button type="button" className="btn btn-secondary btn-sm" onClick={handleCreateCustomPage}>
                <Plus size={14} /> New page
              </button>
            </div>

            <div className="yg-saved-pages-grid">
              {savedPagesList.map((item) => (
                <div key={item.storageKey} className="yg-saved-page-card">
                  <button
                    type="button"
                    className="yg-saved-page-main"
                    onClick={() => setActiveEditor(item)}
                  >
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
                      {item.pinned && <Star size={12} fill="var(--gold)" color="var(--gold)" style={{ flexShrink: 0 }} />}
                      {item.favorite && <Heart size={12} fill="#B52C69" color="#B52C69" style={{ flexShrink: 0 }} />}
                      <span className="yearly-page-row-title" style={{ fontWeight: 500 }}>{item.title}</span>
                    </span>
                    <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                      {item.monthIndex !== null && item.monthIndex !== undefined
                        ? `${PLANNER_MONTHS[item.monthIndex]?.full} · ${item.category}`
                        : item.category}
                    </span>
                  </button>
                  {item.linkedModule && (
                    <button
                      type="button"
                      className="yg-module-link-chip"
                      onClick={() => onNavigate(item.linkedModule.route, item.linkedModule.route === 'daily' ? { date: todayKey } : undefined)}
                    >
                      {item.linkedModule.label} <ArrowUpRight size={11} />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Local PDF Notebooks (IndexedDB only — preserved 100%) */}
        <section className="card yg-pdf-card" aria-label="Local PDF notebooks">
          <div className="yearly-pdf-top">
            <div>
              <h2 style={{ fontSize: 24 }}>PDF notebooks</h2>
              <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 3, display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                <HardDrive size={14} color="var(--burgundy)" />
                <strong>Stored on this device only (IndexedDB)</strong> — never uploaded or deleted by this redesign.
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
                className="btn btn-secondary btn-sm"
                disabled={importingPdf}
                onClick={() => fileInputRef.current?.click()}
              >
                <Upload size={14} />
                {importingPdf ? 'Importing...' : 'Import PDF'}
              </button>
            </div>
          </div>

          {localPdfs.length > 0 && (
            <div className="yearly-pdf-list" style={{ marginTop: 12 }}>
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

        {/* Collapsed "More pages" section for blank templates */}
        <section className="card yg-more-card" aria-label="More planner pages">
          <button
            type="button"
            className="yg-more-toggle"
            aria-expanded={morePagesOpen}
            onClick={() => setMorePagesOpen((o) => !o)}
          >
            <div>
              <div style={{ fontFamily: 'var(--font-display)', fontSize: 25, color: 'var(--deep-wine)', lineHeight: 1.1 }}>
                More pages
              </div>
              <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', marginTop: 2 }}>
                {blankTemplateCount} blank templates · Finance, goal &amp; daily templates link straight to their live modules
              </div>
            </div>
            <ChevronDown
              size={19}
              color="var(--burgundy)"
              style={{ transform: morePagesOpen ? 'rotate(180deg)' : 'none', transition: 'transform 220ms' }}
            />
          </button>

          <AnimatePresence initial={false}>
            {morePagesOpen && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.22 }}
                style={{ overflow: 'hidden' }}
              >
                <div className="yg-more-body">
                  <div className="yearly-index-head">
                    <div className="yearly-index-tools">
                      <div style={{ position: 'relative', flex: 1 }}>
                        <Search
                          size={15}
                          style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)', pointerEvents: 'none' }}
                        />
                        <input
                          type="search"
                          className="input"
                          style={{ borderRadius: 999, paddingLeft: 38, background: 'var(--card-soft)' }}
                          placeholder="Search blank templates..."
                          value={searchQuery}
                          onChange={(e) => setSearchQuery(e.target.value)}
                        />
                      </div>
                      <button type="button" className="btn btn-primary btn-sm" onClick={handleCreateCustomPage}>
                        <Plus size={14} /> New page
                      </button>
                    </div>
                  </div>

                  {/* Month filter ribbon */}
                  <div className="yearly-month-ribbon" role="tablist" aria-label="Filter blank templates by month">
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

                  {/* Category Lists */}
                  <div className="yg-template-grid">
                    {YEARLY_CATEGORIES.map((cat) => {
                      const rows = blankTemplateBuckets[cat.id] || [];
                      if (rows.length === 0) return null;
                      return (
                        <div key={cat.id} className="yearly-cat-col">
                          <h3 className="yearly-cat-title">{cat.label}</h3>
                          <div className="yearly-cat-list">
                            {rows.map((item) => (
                              <div key={item.storageKey} className="yg-tpl-row">
                                <button
                                  type="button"
                                  className="yg-tpl-main"
                                  onClick={() =>
                                    item.linkedModule
                                      ? onNavigate(
                                          item.linkedModule.route,
                                          item.linkedModule.route === 'daily' ? { date: todayKey } : undefined
                                        )
                                      : setActiveEditor(item)
                                  }
                                >
                                  <span className="yearly-page-row-title">{item.title}</span>
                                  {item.linkedModule ? (
                                    <span className="yg-module-link-chip">
                                      {item.linkedModule.label} <ArrowUpRight size={11} />
                                    </span>
                                  ) : (
                                    <ChevronRight size={14} color="var(--text-muted)" />
                                  )}
                                </button>
                                {item.linkedModule && item.id !== 'prod_daily_plan' && (
                                  <button
                                    type="button"
                                    className="yg-tpl-sheet-btn"
                                    title="Open blank paper template"
                                    onClick={() => setActiveEditor(item)}
                                  >
                                    Sheet
                                  </button>
                                )}
                              </div>
                            ))}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </section>
      </div>

      {/* Page Editor Modal (unchanged — keeps all 12 paper styles, autosave & data!) */}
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
