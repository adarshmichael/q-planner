import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  GripVertical,
  Plus,
  Star,
} from 'lucide-react';
import { usePlanner } from '../context/PlannerContext';
import { useToast } from '../context/ToastContext';
import { computeOverlapLayout, snapMinutes } from '../utils/calendarLayout';
import { getCategory } from '../utils/categories';
import {
  addDays,
  formatDayNumber,
  formatDayShortName,
  formatLongDayTitle,
  formatMonthTitle,
  formatShortDate,
  formatTimeDisplay,
  formatWeekRange,
  fromDateKey,
  getMonthGrid,
  getWeekDays,
  minutesToTime,
  pad2,
  timeToMinutes,
  toDateKey,
} from '../utils/dateUtils';

const START_HOUR = 7;
const END_HOUR = 21; // 07:00 – 21:59 covers early runs and late dinners cleanly
const HOUR_HEIGHT = 56;
const HOURS = Array.from({ length: END_HOUR - START_HOUR + 1 }, (_, i) => START_HOUR + i);
const START_MIN = START_HOUR * 60;
const END_MIN = (END_HOUR + 1) * 60;

export function CalendarPage({ initialView = 'week', initialDate, onOpenQuickAdd, onEditItem }) {
  const {
    tasks,
    events,
    settings,
    todayKey,
    addTask,
    updateTask,
    updateEvent,
    toggleTaskComplete,
  } = usePlanner();
  const { showToast } = useToast();

  const [view, setView] = useState(initialView);
  const [anchorDate, setAnchorDate] = useState(initialDate || todayKey);
  const [selectedDay, setSelectedDay] = useState(initialDate || todayKey);
  const [toPlaceDraft, setToPlaceDraft] = useState('');
  const [now, setNow] = useState(() => new Date());

  // Unified pointer (mouse + touch) drag & resize state
  const [dragState, setDragState] = useState(null);
  // dragState shape when moving: { mode: 'move', kind: 'event'|'task', item, x, y, targetDate, targetMin, active: boolean }
  // dragState shape when resizing: { mode: 'resize', kind: 'event'|'task', item, previewDuration }
  const dragRef = useRef(null);
  const longPressTimerRef = useRef(null);
  const suppressClickRef = useRef(false);
  const colRefs = useRef({});

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 30000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    return () => {
      if (longPressTimerRef.current) clearTimeout(longPressTimerRef.current);
    };
  }, []);

  const weekStartsOn = settings.weekStartsOn ?? 1;
  const weekDays = useMemo(() => getWeekDays(anchorDate, weekStartsOn), [anchorDate, weekStartsOn]);
  const anchorObj = useMemo(() => fromDateKey(anchorDate), [anchorDate]);
  const monthGrid = useMemo(
    () => getMonthGrid(anchorObj.getFullYear(), anchorObj.getMonth(), weekStartsOn),
    [anchorObj, weekStartsOn]
  );

  const weekdayLabels = weekStartsOn === 1
    ? ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
    : ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  const headerTitle = useMemo(() => {
    if (view === 'day') return formatLongDayTitle(anchorDate);
    if (view === 'month') return formatMonthTitle(anchorObj.getFullYear(), anchorObj.getMonth());
    return formatWeekRange(weekDays, true);
  }, [view, anchorDate, anchorObj, weekDays]);

  const unplacedTasks = useMemo(
    () =>
      tasks
        .filter((t) => !t.completed && !t.scheduledTime)
        .sort((a, b) => {
          if (a.priority !== b.priority) return a.priority ? -1 : 1;
          const rank = { high: 0, medium: 1, low: 2 };
          return (rank[a.priorityLevel] ?? 1) - (rank[b.priorityLevel] ?? 1);
        }),
    [tasks]
  );

  const activeColumns = view === 'day' ? [anchorDate] : weekDays;

  const getItemsForDate = (dk) => {
    const evs = events
      .filter((e) => e.date === dk)
      .map((e) => ({
        kind: 'event',
        id: e.id,
        title: e.title,
        time: e.startTime,
        durationMin: Number(e.durationMin) || 60,
        category: e.category,
        location: e.location,
        raw: e,
      }));
    const ts = tasks
      .filter((t) => t.date === dk && t.scheduledTime)
      .map((t) => ({
        kind: 'task',
        id: t.id,
        title: t.title,
        time: t.scheduledTime,
        durationMin: Number(t.durationMin) || 45,
        category: t.category,
        completed: t.completed,
        raw: t,
      }));
    return computeOverlapLayout([...evs, ...ts]);
  };

  // Hit-test pointer coordinates against all rendered calendar day columns (works on BOTH mouse & touch!)
  const resolveSlotFromPoint = (clientX, clientY) => {
    for (const dk of activeColumns) {
      const el = colRefs.current[dk];
      if (!el) continue;
      const rect = el.getBoundingClientRect();
      if (clientX >= rect.left && clientX <= rect.right && clientY >= rect.top - 12 && clientY <= rect.bottom + 12) {
        const relY = Math.max(0, Math.min(rect.height, clientY - rect.top));
        const rawMin = START_MIN + (relY / HOUR_HEIGHT) * 60;
        return { dateKey: dk, minutes: snapMinutes(rawMin, 30, START_MIN, END_MIN - 30) };
      }
    }
    return null;
  };

  // Unified global pointer move/up listeners when dragging or resizing
  useEffect(() => {
    const onMove = (e) => {
      const ds = dragRef.current;
      if (!ds) return;

      const dx = e.clientX - ds.startX;
      const dy = e.clientY - ds.startY;
      const dist = Math.hypot(dx, dy);

      if (ds.mode === 'resize') {
        if (e.cancelable) e.preventDefault();
        const deltaMin = (dy / HOUR_HEIGHT) * 60;
        const maxDur = Math.max(15, END_MIN - ds.itemStartMin);
        const previewDuration = snapMinutes(ds.initialDuration + deltaMin, 15, 15, Math.min(480, maxDur));
        dragRef.current = { ...ds, previewDuration, moved: true };
        setDragState({ ...dragRef.current });
        return;
      }

      // Move mode
      if (!ds.active) {
        if (ds.waitForLongPress) {
          // On touch scroll before long-press triggers, cancel drag so user can scroll freely
          if (dist > 10) {
            if (longPressTimerRef.current) clearTimeout(longPressTimerRef.current);
            dragRef.current = null;
          }
          return;
        }
        if (dist < 6) return;
        ds.active = true;
      }

      if (e.cancelable) e.preventDefault();
      // Gentle viewport auto-scroll while dragging near screen edges (great on phones!)
      if (e.clientY < 68) window.scrollBy(0, -10);
      else if (e.clientY > window.innerHeight - 68) window.scrollBy(0, 10);

      const slot = resolveSlotFromPoint(e.clientX, e.clientY);
      dragRef.current = {
        ...ds,
        active: true,
        moved: true,
        x: e.clientX,
        y: e.clientY,
        targetDate: slot?.dateKey || null,
        targetMin: slot ? slot.minutes : null,
      };
      setDragState({ ...dragRef.current });
    };

    const onUp = () => {
      if (longPressTimerRef.current) clearTimeout(longPressTimerRef.current);
      const ds = dragRef.current;
      dragRef.current = null;
      setDragState(null);
      if (!ds) return;

      if (ds.mode === 'resize' && ds.moved) {
        suppressClickRef.current = true;
        setTimeout(() => { suppressClickRef.current = false; }, 120);
        const oldDur = ds.initialDuration;
        const newDur = ds.previewDuration;
        if (newDur !== oldDur) {
          if (ds.kind === 'event') {
            updateEvent(ds.item.id, { durationMin: newDur });
            showToast(`Duration set to ${newDur} min`, {
              tone: 'success',
              actionLabel: 'Undo',
              onAction: () => updateEvent(ds.item.id, { durationMin: oldDur }),
            });
          } else {
            updateTask(ds.item.id, { durationMin: newDur });
            showToast(`Task block set to ${newDur} min`, {
              tone: 'success',
              actionLabel: 'Undo',
              onAction: () => updateTask(ds.item.id, { durationMin: oldDur }),
            });
          }
        }
        return;
      }

      if (ds.mode === 'move' && ds.active && ds.targetDate && ds.targetMin !== null) {
        suppressClickRef.current = true;
        setTimeout(() => { suppressClickRef.current = false; }, 120);
        const newTime = minutesToTime(ds.targetMin);
        const newDate = ds.targetDate;
        const prevDate = ds.item.date || '';
        const prevTime = ds.kind === 'event' ? ds.item.startTime : ds.item.scheduledTime || '';

        if (ds.kind === 'event') {
          if (newDate !== prevDate || newTime !== prevTime) {
            updateEvent(ds.item.id, { date: newDate, startTime: newTime });
            showToast(
              `Moved "${ds.item.title}" to ${formatShortDate(newDate)} ${formatTimeDisplay(newTime, settings.timeFormat)}`,
              {
                tone: 'success',
                actionLabel: 'Undo',
                onAction: () => updateEvent(ds.item.id, { date: prevDate, startTime: prevTime }),
              }
            );
          }
        } else {
          if (newDate !== prevDate || newTime !== prevTime) {
            updateTask(ds.item.id, { date: newDate, scheduledTime: newTime });
            showToast(
              `Placed "${ds.item.title}" at ${formatShortDate(newDate)} ${formatTimeDisplay(newTime, settings.timeFormat)}`,
              {
                tone: 'success',
                actionLabel: 'Undo',
                onAction: () => updateTask(ds.item.id, { date: prevDate, scheduledTime: prevTime }),
              }
            );
          }
        }
      }
    };

    window.addEventListener('pointermove', onMove, { passive: false });
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
  });

  const startMoveDrag = (e, kind, item, options = {}) => {
    if (e.button !== undefined && e.button !== 0 && e.pointerType === 'mouse') return;
    const isTouch = e.pointerType === 'touch';
    const immediate = options.immediate || !isTouch;

    const initial = {
      mode: 'move',
      kind,
      item,
      startX: e.clientX,
      startY: e.clientY,
      x: e.clientX,
      y: e.clientY,
      active: false,
      moved: false,
      waitForLongPress: !immediate,
      targetDate: null,
      targetMin: null,
    };
    dragRef.current = initial;

    if (immediate) {
      window.getSelection?.()?.removeAllRanges?.();
      if (options.immediate && isTouch) {
        initial.active = true;
        const slot = resolveSlotFromPoint(e.clientX, e.clientY);
        initial.targetDate = slot?.dateKey || null;
        initial.targetMin = slot ? slot.minutes : null;
        setDragState({ ...initial });
      }
    } else {
      if (longPressTimerRef.current) clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = setTimeout(() => {
        if (!dragRef.current || dragRef.current.item.id !== item.id) return;
        window.getSelection?.()?.removeAllRanges?.();
        const slot = resolveSlotFromPoint(dragRef.current.x, dragRef.current.y);
        dragRef.current = {
          ...dragRef.current,
          waitForLongPress: false,
          active: true,
          moved: true,
          targetDate: slot?.dateKey || null,
          targetMin: slot ? slot.minutes : null,
        };
        setDragState({ ...dragRef.current });
        navigator.vibrate?.(12);
      }, 240);
    }
  };

  const startResizeDrag = (e, item) => {
    e.stopPropagation();
    if (e.cancelable) e.preventDefault();
    const initialDuration = Number(item.durationMin) || (item.kind === 'event' ? 60 : 45);
    const ds = {
      mode: 'resize',
      kind: item.kind,
      item: item.raw,
      itemStartMin: timeToMinutes(item.time),
      startX: e.clientX,
      startY: e.clientY,
      initialDuration,
      previewDuration: initialDuration,
      moved: false,
    };
    dragRef.current = ds;
    setDragState({ ...ds });
  };

  const handleShift = (dir) => {
    if (view === 'day') {
      const next = addDays(anchorDate, dir);
      setAnchorDate(next);
      setSelectedDay(next);
    } else if (view === 'week') {
      const next = addDays(anchorDate, dir * 7);
      setAnchorDate(next);
      setSelectedDay(next);
    } else {
      const d = new Date(anchorObj.getFullYear(), anchorObj.getMonth() + dir, 1);
      const next = toDateKey(d);
      setAnchorDate(next);
      setSelectedDay(next);
    }
  };

  const handleAddUnplacedTask = (e) => {
    e.preventDefault();
    const clean = toPlaceDraft.trim();
    if (!clean) return;
    addTask({ title: clean, date: selectedDay, dueDate: selectedDay, category: 'blush' });
    setToPlaceDraft('');
    showToast('Task added to To place', { tone: 'success' });
  };

  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  const showNowLine = nowMinutes >= START_MIN && nowMinutes <= END_MIN;
  const nowTopPx = ((nowMinutes - START_MIN) / 60) * HOUR_HEIGHT;

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
      style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-grid)' }}
    >
      {/* Coastal-sky tinted editorial Calendar Header (matches second screenshot!) */}
      <section className="page-hero cal-hero-banner">
        <div className="cal-hero-waves" aria-hidden="true">
          <svg viewBox="0 0 1200 180" preserveAspectRatio="xMidYMid slice" style={{ width: '100%', height: '100%', display: 'block' }}>
            <defs>
              <linearGradient id="calSkyGrad" x1="0" y1="0" x2="1" y2="0.2">
                <stop offset="0%" stopColor="#FFFBFC" />
                <stop offset="44%" stopColor="#F5FAFC" />
                <stop offset="76%" stopColor="#C8E1EE" />
                <stop offset="100%" stopColor="#8EC0D6" />
              </linearGradient>
            </defs>
            <rect width="1200" height="180" fill="url(#calSkyGrad)" />
            <g stroke="rgba(255,255,255,0.65)" strokeLinecap="round" fill="none">
              <path d="M720 62 Q800 54 880 62" strokeWidth="2.2" />
              <path d="M840 94 Q950 86 1060 94" strokeWidth="2.8" />
              <path d="M960 128 Q1060 120 1160 128" strokeWidth="2.2" />
              <path d="M760 144 Q860 136 960 144" strokeWidth="1.8" />
            </g>
          </svg>
        </div>

        <div className="page-hero-content">
          <h1>{headerTitle}</h1>
          <p className="page-hero-subtitle">
            Add events here, drag to reschedule (hold or grab handle on phone), or resize duration.
          </p>
        </div>

        <div className="page-hero-actions">
          <div className="segmented" role="tablist" aria-label="Calendar view">
            {['day', 'week', 'month'].map((v) => (
              <button
                key={v}
                type="button"
                role="tab"
                aria-selected={view === v}
                className={`segmented-btn ${view === v ? 'active' : ''}`}
                onClick={() => setView(v)}
              >
                {view === v && (
                  <motion.span
                    layoutId="calViewSegBg"
                    className="segmented-bg"
                    transition={{ type: 'spring', stiffness: 450, damping: 34 }}
                  />
                )}
                {v.charAt(0).toUpperCase() + v.slice(1)}
              </button>
            ))}
          </div>

          <button
            type="button"
            className="btn-icon"
            style={{ background: 'rgba(255,251,252,0.92)', border: '1px solid var(--border)' }}
            onClick={() => handleShift(-1)}
            aria-label="Previous period"
          >
            <ChevronLeft size={16} />
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            style={{ background: 'rgba(255,251,252,0.94)' }}
            onClick={() => {
              setAnchorDate(todayKey);
              setSelectedDay(todayKey);
            }}
          >
            Today
          </button>
          <button
            type="button"
            className="btn-icon"
            style={{ background: 'rgba(255,251,252,0.92)', border: '1px solid var(--border)' }}
            onClick={() => handleShift(1)}
            aria-label="Next period"
          >
            <ChevronRight size={16} />
          </button>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => onOpenQuickAdd('event', selectedDay)}
          >
            Add event
          </button>
        </div>
      </section>

      <div className={view === 'month' ? '' : 'calendar-shell'}>
        <section className="card cal-grid-card" aria-label="Calendar grid">
          {view === 'month' ? (
            <>
              <div className="cal-month-weekdays">
                {weekdayLabels.map((lbl) => (
                  <div key={lbl} className="cal-month-weekday">{lbl}</div>
                ))}
              </div>
              <div className="cal-month-grid">
                {monthGrid.map((cell) => {
                  const items = getItemsForDate(cell.key);
                  const isToday = cell.key === todayKey;
                  const isSelected = cell.key === selectedDay;
                  const visible = items.slice(0, 3);
                  const extra = items.length - visible.length;
                  return (
                    <button
                      key={cell.key}
                      type="button"
                      className={`cal-month-cell ${cell.inMonth ? '' : 'muted'} ${isToday ? 'today' : ''} ${isSelected && !isToday ? 'selected' : ''}`}
                      onClick={() => {
                        setSelectedDay(cell.key);
                        setAnchorDate(cell.key);
                        setView('day');
                      }}
                    >
                      <span
                        className="tabular"
                        style={{
                          fontSize: 12.5,
                          fontWeight: isToday ? 700 : 500,
                          color: isToday ? 'var(--burgundy)' : cell.inMonth ? 'var(--text)' : 'var(--text-muted)',
                        }}
                      >
                        {cell.dayNum}
                      </span>
                      {visible.map((item) => {
                        const cat = getCategory(item.category);
                        return (
                          <span
                            key={`${item.kind}_${item.id}`}
                            className="cal-month-pill"
                            style={{ background: cat.bg, color: cat.ink }}
                          >
                            {item.title}
                          </span>
                        );
                      })}
                      {extra > 0 && (
                        <span style={{ fontSize: 10.5, color: 'var(--text-secondary)', fontWeight: 500 }}>
                          {extra} more
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </>
          ) : (
            <div className="cal-scroll">
              <div className={`cal-week-head ${view === 'day' ? 'single-day' : ''}`}>
                <div aria-hidden="true" />
                {activeColumns.map((dk) => {
                  const isToday = dk === todayKey;
                  const isSelected = dk === selectedDay;
                  return (
                    <button
                      key={dk}
                      type="button"
                      className={`cal-day-head-btn ${isToday ? 'today' : ''} ${isSelected ? 'selected' : ''}`}
                      onClick={() => {
                        setSelectedDay(dk);
                        setAnchorDate(dk);
                      }}
                      onDoubleClick={() => {
                        setSelectedDay(dk);
                        setAnchorDate(dk);
                        setView('day');
                      }}
                    >
                      <span style={{ fontSize: 12, color: isSelected ? 'var(--burgundy)' : 'var(--text-secondary)', fontWeight: isSelected ? 600 : 500 }}>
                        {formatDayShortName(dk)}
                      </span>
                      <span className="cal-day-head-num tabular">{formatDayNumber(dk)}</span>
                    </button>
                  );
                })}
              </div>

              <div className={`cal-time-body ${view === 'day' ? 'single-day' : ''}`}>
                <div className="cal-time-axis">
                  {HOURS.map((hour) => (
                    <div key={hour} className="cal-time-tick">
                      {formatTimeDisplay(`${pad2(hour)}:00`, settings.timeFormat)}
                    </div>
                  ))}
                </div>

                {activeColumns.map((dk) => {
                  const items = getItemsForDate(dk);
                  const isToday = dk === todayKey;
                  const isSelected = dk === selectedDay;
                  const dropActive = dragState?.mode === 'move' && dragState.active && dragState.targetDate === dk && dragState.targetMin !== null;
                  const dropTop = dropActive ? ((dragState.targetMin - START_MIN) / 60) * HOUR_HEIGHT : 0;

                  return (
                    <div
                      key={dk}
                      ref={(el) => { colRefs.current[dk] = el; }}
                      className={`cal-col ${isSelected ? 'selected-col' : ''}`}
                    >
                      {HOURS.map((hour) => (
                        <div
                          key={`${dk}_${hour}`}
                          className="cal-slot"
                          onClick={() => {
                            if (suppressClickRef.current) {
                              suppressClickRef.current = false;
                              return;
                            }
                            setSelectedDay(dk);
                            onOpenQuickAdd('event', dk, `${pad2(hour)}:00`);
                          }}
                          role="button"
                          tabIndex={0}
                          aria-label={`Add event on ${dk} at ${pad2(hour)}:00`}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              onOpenQuickAdd('event', dk, `${pad2(hour)}:00`);
                            }
                          }}
                        />
                      ))}

                      {/* Live slot snap indicator during drag */}
                      {dropActive && (
                        <div
                          className="cal-drop-preview"
                          style={{
                            top: dropTop,
                            height: Math.max(28, ((Number(dragState.item?.durationMin) || 45) / 60) * HOUR_HEIGHT),
                          }}
                        >
                          <span className="tabular">
                            {formatTimeDisplay(minutesToTime(dragState.targetMin), settings.timeFormat)} · {dragState.item?.title}
                          </span>
                        </div>
                      )}

                      {isToday && showNowLine && (
                        <div className="cal-now-line" style={{ top: nowTopPx }} aria-hidden="true" />
                      )}

                      {items.map((item) => {
                        const isResizing = dragState?.mode === 'resize' && dragState.item?.id === item.id;
                        const isMovingThis = dragState?.mode === 'move' && dragState.active && dragState.item?.id === item.id;
                        const shownDuration = isResizing ? dragState.previewDuration : item.durationMin;
                        const clampedStart = Math.max(START_MIN, Math.min(END_MIN - 20, item.startMin));
                        const top = ((clampedStart - START_MIN) / 60) * HOUR_HEIGHT;
                        const height = Math.max(30, (shownDuration / 60) * HOUR_HEIGHT - 2);
                        const cat = getCategory(item.category);
                        const widthPct = 100 / item.colCount;
                        const leftPct = item.colIndex * widthPct;

                        return (
                          <div
                            key={`${item.kind}_${item.id}`}
                            className={`cal-event-block ${isMovingThis ? 'dragging' : ''} ${isResizing ? 'resizing' : ''}`}
                            style={{
                              top,
                              height,
                              left: `calc(${leftPct}% + 3px)`,
                              width: `calc(${widthPct}% - 6px)`,
                              background: cat.bg,
                              borderLeftColor: cat.dot,
                              borderLeftStyle: item.kind === 'task' ? 'dashed' : 'solid',
                              color: cat.ink,
                              opacity: isMovingThis ? 0.38 : item.completed ? 0.65 : 1,
                            }}
                            onPointerDown={(e) => startMoveDrag(e, item.kind, item.raw)}
                            onContextMenu={(e) => e.preventDefault()}
                            onDragStart={(e) => e.preventDefault()}
                            onClick={(e) => {
                              e.stopPropagation();
                              if (suppressClickRef.current) {
                                suppressClickRef.current = false;
                                return;
                              }
                              onEditItem({ kind: item.kind, item: item.raw });
                            }}
                            role="button"
                            tabIndex={0}
                            aria-label={`${item.title} at ${formatTimeDisplay(item.time, settings.timeFormat)}, ${shownDuration} minutes`}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') onEditItem({ kind: item.kind, item: item.raw });
                            }}
                          >
                            <div className="cal-event-top">
                              <div style={{ minWidth: 0, flex: 1 }}>
                                <div style={{ fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', textDecoration: item.completed ? 'line-through' : 'none' }}>
                                  {item.title}
                                </div>
                                <div className="tabular" style={{ fontSize: 11, opacity: 0.82 }}>
                                  {formatTimeDisplay(item.time, settings.timeFormat)}
                                  {height >= 44 ? ` – ${formatTimeDisplay(minutesToTime(item.startMin + shownDuration), settings.timeFormat)}` : ''}
                                </div>
                              </div>
                              <span
                                className="cal-drag-grip"
                                title="Drag to move"
                                onContextMenu={(e) => e.preventDefault()}
                                onDragStart={(e) => e.preventDefault()}
                                onPointerDown={(e) => {
                                  e.stopPropagation();
                                  startMoveDrag(e, item.kind, item.raw, { immediate: true });
                                }}
                              >
                                <GripVertical size={13} />
                              </span>
                            </div>

                            {/* Bottom duration resize handle (mouse + touch) */}
                            <div
                              className="cal-resize-handle"
                              title="Drag to resize duration"
                              aria-label={`Resize duration of ${item.title}`}
                              onContextMenu={(e) => e.preventDefault()}
                              onDragStart={(e) => e.preventDefault()}
                              onPointerDown={(e) => startResizeDrag(e, item)}
                            >
                              <span className="cal-resize-pill" />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </section>

        {/* Right "To place" panel (matches second screenshot!) */}
        {view !== 'month' && (
          <aside className="card to-place-card" aria-label="Unscheduled tasks">
            <div>
              <h2 style={{ fontSize: 27 }}>To place</h2>
              <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 3 }}>
                Drag a task onto a time (or grab its handle on phone).
              </p>
            </div>

            {unplacedTasks.length === 0 ? (
              <p style={{ fontSize: 13.5, color: 'var(--text-muted)', padding: '8px 0' }}>
                All tasks are placed or completed.
              </p>
            ) : (
              <div>
                {unplacedTasks.map((t) => {
                  const isDraggingThis = dragState?.mode === 'move' && dragState.active && dragState.item?.id === t.id;
                  return (
                    <div
                      key={t.id}
                      className={`to-place-item ${isDraggingThis ? 'dragging' : ''}`}
                      onContextMenu={(e) => e.preventDefault()}
                      onDragStart={(e) => e.preventDefault()}
                      onPointerDown={(e) => {
                        if (e.target.closest('button')) return;
                        startMoveDrag(e, 'task', t);
                      }}
                    >
                      <button
                        type="button"
                        className="check-circle"
                        style={{ width: 20, height: 20, minWidth: 20 }}
                        onClick={() => toggleTaskComplete(t.id, selectedDay)}
                        aria-label={`Mark "${t.title}" complete`}
                        title="Complete (+10 XP)"
                      >
                        {t.completed && <Check size={12} strokeWidth={2.5} />}
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          if (suppressClickRef.current) {
                            suppressClickRef.current = false;
                            return;
                          }
                          onEditItem({ kind: 'task', item: t });
                        }}
                        style={{
                          flex: 1,
                          minWidth: 0,
                          textAlign: 'left',
                          fontSize: 13.5,
                          color: 'var(--text)',
                          lineHeight: 1.35,
                          overflowWrap: 'anywhere',
                        }}
                      >
                        {t.title}
                      </button>

                      <button
                        type="button"
                        className="btn-icon"
                        style={{ width: 26, height: 26 }}
                        onClick={() => updateTask(t.id, { priority: !t.priority })}
                        aria-label={t.priority ? 'Unstar task' : 'Star task'}
                      >
                        <Star
                          size={14}
                          fill={t.priority ? 'var(--gold)' : 'none'}
                          color={t.priority ? 'var(--gold)' : 'var(--text-muted)'}
                        />
                      </button>

                      <span
                        className="cal-drag-grip"
                        style={{ touchAction: 'none', color: 'var(--text-muted)' }}
                        title="Drag onto calendar"
                        onContextMenu={(e) => e.preventDefault()}
                        onDragStart={(e) => e.preventDefault()}
                        onPointerDown={(e) => {
                          e.stopPropagation();
                          startMoveDrag(e, 'task', t, { immediate: true });
                        }}
                      >
                        <GripVertical size={15} />
                      </span>
                    </div>
                  );
                })}
              </div>
            )}

            <form onSubmit={handleAddUnplacedTask} style={{ display: 'flex', gap: 8, marginTop: 4 }}>
              <input
                type="text"
                className="input"
                placeholder="Add a task"
                value={toPlaceDraft}
                onChange={(e) => setToPlaceDraft(e.target.value)}
              />
              <button
                type="submit"
                className="btn-icon"
                style={{ width: 40, height: 40, flexShrink: 0, background: 'var(--bg-secondary)', color: 'var(--deep-wine)' }}
                aria-label="Add unplaced task"
              >
                <Plus size={18} />
              </button>
            </form>
          </aside>
        )}
      </div>

      {/* Floating ghost pill following finger/cursor while dragging */}
      {dragState?.mode === 'move' && dragState.active && (
        <div
          className="cal-drag-ghost"
          style={{
            left: dragState.x,
            top: dragState.y,
            background: getCategory(dragState.item?.category).bg,
            color: getCategory(dragState.item?.category).ink,
            borderColor: getCategory(dragState.item?.category).dot,
          }}
        >
          <span style={{ fontWeight: 600 }}>{dragState.item?.title}</span>
          {dragState.targetDate && dragState.targetMin !== null && (
            <span className="tabular" style={{ fontSize: 11.5, opacity: 0.85 }}>
              {formatShortDate(dragState.targetDate)} · {formatTimeDisplay(minutesToTime(dragState.targetMin), settings.timeFormat)}
            </span>
          )}
        </div>
      )}
    </motion.div>
  );
}
