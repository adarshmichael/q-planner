import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Calendar,
  Check,
  ChevronLeft,
  ChevronRight,
  Flame,
  Image as ImageIcon,
  LayoutList,
  Moon,
  PencilLine,
  Play,
  Plus,
  Sparkles,
  Sprout,
  Star,
  Sun,
} from 'lucide-react';
import {
  BANNER_SCENES,
  FloatingPetals,
  HeroBannerArt,
  resolveActiveScene,
} from '../assets/BannerScenes';
import { HabitPlantArt } from '../components/HabitPlantArt';
import { QuickNoteModal } from '../components/QuickNoteModal';
import { Tree365Card } from '../components/Tree365Card';
import { WaterGlassTracker } from '../components/WaterGlassTracker';
import { usePlanner } from '../context/PlannerContext';
import { useToast } from '../context/ToastContext';
import { getCategory } from '../utils/categories';
import { PRIORITY_LEVELS } from '../utils/schemas';
import {
  addDays,
  formatDayHeading,
  formatDayNumber,
  formatDayShortName,
  formatEyebrowDate,
  formatRelativeMinutes,
  formatShortDate,
  formatTimeDisplay,
  formatWeekRange,
  getCurrentTimeHHMM,
  getGreeting,
  getMinutesUntil,
  getWeekDays,
  timeToMinutes,
} from '../utils/dateUtils';
import {
  HABIT_XP,
  calculateHabitStreak,
  calculateWeekHabitStats,
  getHabitValueOnDate,
  isHabitDoneOnDate,
} from '../utils/gamification';
import { parseQuickAdd } from '../utils/quickAddParser';

export function HomePage({ onNavigate, onOpenQuickAdd, onEditItem }) {
  const {
    tasks,
    events,
    habits,
    habitLogs,
    dailyNotes,
    settings,
    todayKey,
    displayName,
    xp,
    streaks,
    hasAnyData,
    dataLoading,
    updateSettings,
    addTask,
    addEvent,
    toggleTaskComplete,
    updateTask,
    toggleHabitCompletion,
    updateDailyNote,
    pourWater,
    loadDemoData,
  } = usePlanner();
  const { showToast } = useToast();

  const [selectedDay, setSelectedDay] = useState(todayKey);
  const [quickText, setQuickText] = useState('');
  const [priorityDraft, setPriorityDraft] = useState('');
  const [sceneOpen, setSceneOpen] = useState(false);
  const [noteModalOpen, setNoteModalOpen] = useState(false);
  const [editingMetric, setEditingMetric] = useState(null); // 'sleep' | 'steps' | null
  const [metricInput, setMetricInput] = useState('');
  const [xpPopId, setXpPopId] = useState(null);
  const [now, setNow] = useState(() => new Date());
  const [parallax, setParallax] = useState({ x: 0, y: 0 });
  const sceneMenuRef = useRef(null);
  const xpPopTimerRef = useRef(null);

  useEffect(() => () => {
    if (xpPopTimerRef.current) clearTimeout(xpPopTimerRef.current);
  }, []);

  // Live clock updating cleanly every 15s (always accurate to the minute)
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 15000);
    return () => clearInterval(id);
  }, []);

  // Gentle scroll parallax (lightweight, disabled with reducedMotion)
  useEffect(() => {
    if (settings.reducedMotion) return undefined;
    const onScroll = () => {
      const y = Math.min(1, Math.max(-1, window.scrollY / 420));
      setParallax((prev) => ({ x: prev.x, y: y * 0.9 }));
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [settings.reducedMotion]);

  useEffect(() => {
    if (!sceneOpen) return undefined;
    const onOutside = (e) => {
      if (sceneMenuRef.current && !sceneMenuRef.current.contains(e.target)) {
        setSceneOpen(false);
      }
    };
    const onKey = (e) => {
      if (e.key === 'Escape') setSceneOpen(false);
    };
    document.addEventListener('pointerdown', onOutside);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onOutside);
      window.removeEventListener('keydown', onKey);
    };
  }, [sceneOpen]);

  const activeScene = resolveActiveScene(settings.bannerScene, now);
  const isNight = activeScene === 'night';
  const currentSceneObj =
    BANNER_SCENES.find((s) => s.id === (settings.bannerScene === 'cherry' ? 'auto' : settings.bannerScene)) ||
    BANNER_SCENES[0];

  const weekDays = useMemo(
    () => getWeekDays(selectedDay, settings.weekStartsOn ?? 1),
    [selectedDay, settings.weekStartsOn]
  );

  const weekHabitStats = useMemo(
    () => calculateWeekHabitStats(habits, habitLogs, weekDays, todayKey),
    [habits, habitLogs, weekDays, todayKey]
  );

  const parsedPreview = useMemo(
    () => (quickText.trim().length > 2 ? parseQuickAdd(quickText, selectedDay) : null),
    [quickText, selectedDay]
  );

  const dayEvents = useMemo(
    () =>
      events
        .filter((e) => e.date === selectedDay)
        .sort((a, b) => timeToMinutes(a.startTime) - timeToMinutes(b.startTime)),
    [events, selectedDay]
  );

  const dayScheduledTasks = useMemo(
    () =>
      tasks
        .filter((t) => t.date === selectedDay && t.scheduledTime)
        .sort((a, b) => timeToMinutes(a.scheduledTime) - timeToMinutes(b.scheduledTime)),
    [tasks, selectedDay]
  );

  const combinedSchedule = useMemo(() => {
    const evItems = dayEvents.map((e) => ({
      kind: 'event',
      id: e.id,
      title: e.title,
      time: e.startTime,
      category: e.category,
      location: e.location,
      raw: e,
    }));
    const tItems = dayScheduledTasks.map((t) => ({
      kind: 'task',
      id: t.id,
      title: t.title,
      time: t.scheduledTime,
      category: t.category,
      completed: t.completed,
      raw: t,
    }));
    return [...evItems, ...tItems].sort((a, b) => timeToMinutes(a.time) - timeToMinutes(b.time));
  }, [dayEvents, dayScheduledTasks]);

  const upNext = useMemo(() => {
    if (!combinedSchedule.length) return null;
    if (selectedDay === todayKey) {
      const nowMin = now.getHours() * 60 + now.getMinutes();
      const upcoming = combinedSchedule.find((i) => !i.completed && timeToMinutes(i.time) >= nowMin - 30);
      return upcoming || combinedSchedule[0];
    }
    return combinedSchedule[0];
  }, [combinedSchedule, selectedDay, todayKey, now]);

  const tasksForDay = useMemo(
    () => tasks.filter((t) => t.date === selectedDay),
    [tasks, selectedDay]
  );

  const tasksDoneDay = useMemo(
    () => tasksForDay.filter((t) => t.completed).length,
    [tasksForDay]
  );

  const tasksLeftCount = tasksForDay.length - tasksDoneDay;

  const habitsDoneSelected = useMemo(
    () => habits.filter((h) => isHabitDoneOnDate(habitLogs, selectedDay, h.id)).length,
    [habits, habitLogs, selectedDay]
  );

  const habitsDoneToday = useMemo(
    () => habits.filter((h) => isHabitDoneOnDate(habitLogs, todayKey, h.id)).length,
    [habits, habitLogs, todayKey]
  );

  const tasksToday = useMemo(() => tasks.filter((t) => t.date === todayKey), [tasks, todayKey]);
  const todayTotalItems = habits.length + tasksToday.length;
  const todayDoneItems = habitsDoneToday + tasksToday.filter((t) => t.completed).length;
  const todayProgressPct = todayTotalItems > 0 ? Math.round((todayDoneItems / todayTotalItems) * 100) : 0;

  // Daily progress for the selected day in the burgundy card
  const dayTotalItems = habits.length + tasksForDay.length;
  const dayDoneItems = habitsDoneSelected + tasksDoneDay;
  const dayProgressPct = dayTotalItems > 0 ? Math.round((dayDoneItems / dayTotalItems) * 100) : 0;

  const topThreeTasks = useMemo(
    () =>
      tasks
        .filter((t) => t.date === selectedDay || (selectedDay === todayKey && !t.date))
        .sort((a, b) => {
          if (a.completed !== b.completed) return a.completed ? 1 : -1;
          if (a.priority !== b.priority) return a.priority ? -1 : 1;
          return 0;
        })
        .slice(0, 5),
    [tasks, selectedDay, todayKey]
  );

  const dayMeta = dailyNotes[selectedDay] || {};
  const sleepVal = dayMeta.sleepHours ?? null;
  const stepsVal = dayMeta.steps ?? null;

  const waterHabit = habits.find((h) => h.preset === 'water' || h.icon === 'droplet');
  const waterGoal = waterHabit
    ? Math.max(1, Number(waterHabit.targetCount) || 8)
    : Math.max(1, Number(settings.waterGoal) || 8);
  const waterTodayCount = Number(dailyNotes[selectedDay]?.water) || 0;

  // Today's focus spotlight: top active priority task on selectedDay, or next scheduled item
  const focusTask = useMemo(
    () =>
      tasksForDay
        .filter((t) => !t.completed)
        .sort((a, b) => {
          if (a.priority !== b.priority) return a.priority ? -1 : 1;
          const rank = { high: 0, medium: 1, low: 2 };
          return (rank[a.priorityLevel] ?? 1) - (rank[b.priorityLevel] ?? 1);
        })[0] || null,
    [tasksForDay]
  );

  const handleHabitCardClick = (h) => {
    const wasDone = isHabitDoneOnDate(habitLogs, selectedDay, h.id);
    toggleHabitCompletion(h.id, selectedDay);
    if (!wasDone) {
      setXpPopId(h.id);
      if (xpPopTimerRef.current) clearTimeout(xpPopTimerRef.current);
      xpPopTimerRef.current = setTimeout(() => setXpPopId(null), 1100);
    }
  };

  const handleHeroQuickSubmit = (e) => {
    e.preventDefault();
    if (!quickText.trim()) {
      onOpenQuickAdd('task', selectedDay);
      return;
    }
    const parsed = parseQuickAdd(quickText, selectedDay);
    if (!parsed) return;
    if (parsed.kind === 'event') {
      addEvent({
        title: parsed.title,
        date: parsed.date,
        startTime: parsed.startTime,
        durationMin: 60,
        category: 'blush',
      });
      showToast(
        `Scheduled "${parsed.title}" for ${formatShortDate(parsed.date)} at ${formatTimeDisplay(parsed.startTime, settings.timeFormat)}`,
        { tone: 'success' }
      );
    } else {
      addTask({
        title: parsed.title,
        date: parsed.date,
        category: 'blush',
      });
      showToast(`Added "${parsed.title}" to ${parsed.date === todayKey ? 'today' : formatShortDate(parsed.date)}`, {
        tone: 'success',
      });
    }
    setQuickText('');
  };

  const handleAddPriority = (e) => {
    e.preventDefault();
    const clean = priorityDraft.trim();
    if (!clean) return;
    addTask({ title: clean, date: selectedDay, priority: true, category: 'peach' });
    setPriorityDraft('');
    showToast('Priority task added', { tone: 'success' });
  };

  const openMetricEditor = (kind) => {
    setEditingMetric(kind);
    if (kind === 'sleep') setMetricInput(sleepVal !== null ? String(sleepVal) : '');
    else setMetricInput(stepsVal !== null ? String(stepsVal) : '');
  };

  const saveMetric = (e) => {
    e.preventDefault();
    const raw = metricInput.trim();
    if (editingMetric === 'sleep') {
      if (raw === '') {
        updateDailyNote(selectedDay, { sleepHours: null });
        showToast('Sleep entry cleared');
      } else {
        const val = Number(raw);
        if (!Number.isFinite(val) || val < 0 || val > 24) {
          showToast('Enter sleep hours between 0 and 24', { tone: 'error' });
          return;
        }
        updateDailyNote(selectedDay, { sleepHours: Math.round(val * 10) / 10 });
        showToast(`Saved ${Math.round(val * 10) / 10}h sleep`, { tone: 'success' });
      }
    } else if (editingMetric === 'steps') {
      if (raw === '') {
        updateDailyNote(selectedDay, { steps: null });
        showToast('Steps entry cleared');
      } else {
        const val = Math.round(Number(raw.replace(/,/g, '')));
        if (!Number.isFinite(val) || val < 0 || val > 150000) {
          showToast('Enter steps between 0 and 150,000', { tone: 'error' });
          return;
        }
        updateDailyNote(selectedDay, { steps: val });
        showToast(`Saved ${val.toLocaleString()} steps`, { tone: 'success' });
      }
    }
    setEditingMetric(null);
  };

  const greetingText = getGreeting(now);
  const liveClock = formatTimeDisplay(getCurrentTimeHHMM(now), settings.timeFormat);

  if (dataLoading) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
        <div className="skeleton" style={{ height: 290, borderRadius: 26 }} />
        <div className="skeleton" style={{ height: 240, borderRadius: 22 }} />
      </div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
      style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-grid)' }}
    >
      {/* Hero Landscape Banner (Live Morning / Afternoon / Night sky + clouds + parallax + petals) */}
      <section
        className={`home-hero ${isNight ? 'night-mode' : ''}`}
        aria-label="Welcome banner"
        onPointerMove={(e) => {
          if (settings.reducedMotion) return;
          const rect = e.currentTarget.getBoundingClientRect();
          const nx = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
          const ny = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
          setParallax({ x: nx, y: ny * 0.75 });
        }}
        onPointerLeave={() => setParallax({ x: 0, y: 0 })}
      >
        <div className="hero-art-clip" aria-hidden="true">
          <HeroBannerArt
            scene={activeScene}
            parallax={parallax}
            animate={!settings.reducedMotion}
          />
          {(activeScene === 'morning' || activeScene === 'afternoon' || activeScene === 'night') && (
            <FloatingPetals
              enabled={settings.showPetals !== false && !settings.reducedMotion}
              isNight={isNight}
            />
          )}
        </div>

        <div className="hero-top-row">
          <div className="hero-greeting-block">
            <div className={`eyebrow hero-eyebrow ${isNight ? 'night' : ''}`}>
              {formatEyebrowDate(todayKey)} · <span className="tabular">{liveClock}</span>
            </div>
            <h1 className={`hero-greeting ${isNight ? 'night' : ''}`}>
              {greetingText}
              {displayName ? (
                <>
                  , <em>{displayName}</em>
                </>
              ) : null}
            </h1>

            <button
              type="button"
              className={`hero-meta-btn ${isNight ? 'night' : ''}`}
              onClick={() => onNavigate('habits')}
            >
              <Flame size={15} strokeWidth={1.9} />
              <span className="tabular">{streaks.currentStreak} {streaks.currentStreak === 1 ? 'day' : 'days'}</span>
              <span>·</span>
              <span className="tabular">{xp.xpToday} XP today</span>
              <span>·</span>
              <span className="tabular">{habitsDoneToday} of {habits.length} habits</span>
              <ChevronRight size={14} />
            </button>

            <div className={`hero-progress-strip ${isNight ? 'night' : ''}`}>
              <div className="hero-progress-track">
                <div className="hero-progress-fill" style={{ width: `${todayProgressPct}%` }} />
              </div>
              <span className="tabular hero-progress-label">
                {todayTotalItems > 0 ? `${todayProgressPct}% today` : 'Start your day'}
              </span>
            </div>
          </div>

          <div className="scene-picker-wrap" ref={sceneMenuRef}>
            <button
              type="button"
              className="scene-pill"
              onClick={() => setSceneOpen((o) => !o)}
              aria-expanded={sceneOpen}
              aria-haspopup="menu"
            >
              {isNight ? <Moon size={14} /> : activeScene === 'morning' || activeScene === 'afternoon' ? <Sun size={14} /> : <ImageIcon size={14} />}
              <span>{currentSceneObj.label}</span>
            </button>
            <AnimatePresence>
              {sceneOpen && (
                <motion.div
                  className="scene-menu"
                  role="menu"
                  initial={{ opacity: 0, y: 6, scale: 0.97 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 4, scale: 0.98 }}
                  transition={{ duration: 0.16 }}
                >
                  {BANNER_SCENES.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      role="menuitem"
                      className={`scene-option ${currentSceneObj.id === s.id ? 'active' : ''}`}
                      onClick={() => {
                        updateSettings({ bannerScene: s.id });
                        setSceneOpen(false);
                      }}
                    >
                      <span className="scene-option-title">{s.label}</span>
                      <span className="scene-option-desc">{s.description}</span>
                    </button>
                  ))}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>

        {/* Floating white pill action bar */}
        <div className="hero-quick-wrap">
          <form className="hero-quick-bar" onSubmit={handleHeroQuickSubmit}>
            <input
              type="text"
              className="hero-quick-input"
              placeholder='Add a task or event (e.g. "Dentist Fri 15:00")'
              value={quickText}
              onChange={(e) => setQuickText(e.target.value)}
              aria-label="Quick add a task or event"
            />
            <button type="submit" className="hero-quick-submit" aria-label="Quick add">
              <Plus size={19} strokeWidth={2.2} />
            </button>
            <span className="hero-quick-divider" aria-hidden="true" />
            <div className="hero-quick-links">
              <button
                type="button"
                className="hero-quick-chip"
                onClick={() => onNavigate('notes')}
              >
                <PencilLine size={15} />
                Write
              </button>
              <button
                type="button"
                className="hero-quick-chip"
                onClick={() => onNavigate('focus')}
              >
                <Play size={14} />
                Focus
              </button>
              <button
                type="button"
                className="hero-quick-chip"
                onClick={() => onNavigate('daily', { date: selectedDay })}
              >
                <LayoutList size={15} />
                Planner
              </button>
              <button
                type="button"
                className="hero-quick-chip"
                onClick={() => onNavigate('calendar', { date: selectedDay })}
              >
                <Calendar size={15} />
                Calendar
              </button>
              <button
                type="button"
                className="hero-quick-chip"
                onClick={() => onNavigate('habits')}
              >
                <Sprout size={15} />
                Habits
              </button>
            </div>
          </form>

          <AnimatePresence>
            {parsedPreview && (
              <motion.div
                className="hero-parse-hint"
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.16 }}
              >
                {parsedPreview.kind === 'event'
                  ? `Event: ${parsedPreview.title} · ${formatShortDate(parsedPreview.date)} at ${formatTimeDisplay(parsedPreview.startTime, settings.timeFormat)}`
                  : `Task: ${parsedPreview.title} · ${parsedPreview.date === todayKey ? 'Today' : formatShortDate(parsedPreview.date)}`}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </section>

      {/* Main Bento: Burgundy Week Card + Schedule Panel */}
      <section className="card home-bento" aria-label="Weekly overview and schedule">
        <div className="home-bento-left">
          <div className="week-panel-top">
            <h2 className="week-panel-title">{formatWeekRange(weekDays)}</h2>
            <div className="week-nav-group">
              <button
                type="button"
                className="week-nav-btn"
                onClick={() => setSelectedDay(addDays(selectedDay, -7))}
                aria-label="Previous week"
              >
                <ChevronLeft size={16} />
              </button>
              <button
                type="button"
                className="week-nav-btn"
                onClick={() => setSelectedDay(todayKey)}
              >
                Today
              </button>
              <button
                type="button"
                className="week-nav-btn"
                onClick={() => setSelectedDay(addDays(selectedDay, 7))}
                aria-label="Next week"
              >
                <ChevronRight size={16} />
              </button>
            </div>
          </div>

          <div className="week-days-row" role="tablist" aria-label="Days of the week">
            {weekDays.map((dk) => {
              const isSelected = dk === selectedDay;
              const isToday = dk === todayKey;
              return (
                <button
                  key={dk}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  className={`week-day-pill ${isSelected ? 'selected' : ''} ${isToday ? 'today' : ''}`}
                  onClick={() => setSelectedDay(dk)}
                >
                  <span className="week-day-name">{formatDayShortName(dk)}</span>
                  <span className="week-day-num">{formatDayNumber(dk)}</span>
                </button>
              );
            })}
          </div>

          {/* Daily & Weekly Progress Bars */}
          <div className="week-progress-pair">
            <div>
              <div className="week-progress-meta">
                <span>{selectedDay === todayKey ? 'Today' : formatShortDate(selectedDay)}</span>
                <span className="tabular">
                  {dayDoneItems}/{dayTotalItems} · {dayProgressPct}%
                </span>
              </div>
              <div className="week-progress-track">
                <div className="week-progress-fill" style={{ width: `${dayProgressPct}%` }} />
              </div>
            </div>
            <div>
              <div className="week-progress-meta">
                <span>Weekly habits</span>
                <span className="tabular">
                  {weekHabitStats.done}/{weekHabitStats.possible} · {weekHabitStats.pct}%
                </span>
              </div>
              <div className="week-progress-track">
                <div className="week-progress-fill" style={{ width: `${weekHabitStats.pct}%` }} />
              </div>
            </div>
          </div>

          <div className="week-panel-foot">
            {habits.length > 0 ? (
              <>
                <span className="tabular">
                  <strong>{weekHabitStats.pct}%</strong> · {weekHabitStats.done} of {weekHabitStats.possible} habits completed so far
                </span>
                {weekHabitStats.deltaPct !== null && (
                  <span style={{ opacity: 0.85 }}>
                    {weekHabitStats.deltaPct === 0
                      ? 'Even with last week'
                      : weekHabitStats.deltaPct > 0
                        ? `+${weekHabitStats.deltaPct} pts vs last week`
                        : `${weekHabitStats.deltaPct} pts vs last week`}
                  </span>
                )}
              </>
            ) : (
              <span>Add your first habit to track weekly consistency</span>
            )}
          </div>
        </div>

        {/* Schedule Panel */}
        <div className="home-bento-right">
          <div className="bento-right-head">
            <span className="bento-day-label">{formatDayHeading(selectedDay)}</span>
            <button
              type="button"
              className="bento-plan-link"
              onClick={() => onNavigate('daily', { date: selectedDay })}
            >
              <PencilLine size={14} />
              Plan day
            </button>
          </div>

          {upNext ? (
            <button
              type="button"
              className="up-next-box"
              onClick={() => onEditItem({ kind: upNext.kind, item: upNext.raw })}
            >
              <div style={{ minWidth: 0 }}>
                <div className="eyebrow" style={{ color: 'var(--gold)' }}>
                  UP NEXT · {formatTimeDisplay(upNext.time, settings.timeFormat)}
                </div>
                <div className="up-next-title">{upNext.title}</div>
                {upNext.location && (
                  <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 3 }}>
                    {upNext.location}
                  </div>
                )}
              </div>
              <ChevronRight size={18} style={{ color: 'var(--text-secondary)', flexShrink: 0 }} />
            </button>
          ) : (
            <div style={{ padding: '6px 0' }}>
              <div className="eyebrow">UP NEXT</div>
              <div className="up-next-title" style={{ color: 'var(--text-secondary)' }}>
                An open, calm day
              </div>
              <div style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 4 }}>
                No timed events on {selectedDay === todayKey ? 'today' : formatShortDate(selectedDay)} yet.
              </div>
            </div>
          )}

          {/* 5-KPI Row matching screenshot: Habits, Tasks left, Events, Sleep, Steps */}
          <div className="bento-kpis-5">
            <div>
              <div className="bento-kpi-label">Habits</div>
              <div className="bento-kpi-val">
                {habitsDoneSelected} / {habits.length}
              </div>
            </div>
            <div>
              <div className="bento-kpi-label">Tasks left</div>
              <div className="bento-kpi-val">{tasksLeftCount}</div>
            </div>
            <div>
              <div className="bento-kpi-label">Events</div>
              <div className="bento-kpi-val">{dayEvents.length}</div>
            </div>
            <button
              type="button"
              className="kpi-editable-btn"
              onClick={() => openMetricEditor('sleep')}
              title="Tap to log sleep hours"
            >
              <span className="bento-kpi-label">Sleep</span>
              <span className="bento-kpi-val">{sleepVal !== null ? `${sleepVal}h` : '—'}</span>
            </button>
            <button
              type="button"
              className="kpi-editable-btn"
              onClick={() => openMetricEditor('steps')}
              title="Tap to log daily steps"
            >
              <span className="bento-kpi-label">Steps</span>
              <span className="bento-kpi-val">{stepsVal !== null ? stepsVal.toLocaleString() : '—'}</span>
            </button>
          </div>

          <AnimatePresence>
            {editingMetric && (
              <motion.form
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                onSubmit={saveMetric}
                className="metric-inline-form"
              >
                <label htmlFor="metric-val" style={{ fontSize: 12.5, fontWeight: 500, color: 'var(--deep-wine)', whiteSpace: 'nowrap' }}>
                  {editingMetric === 'sleep' ? 'Sleep (hours)' : 'Steps'}
                </label>
                <input
                  id="metric-val"
                  type="number"
                  step={editingMetric === 'sleep' ? '0.5' : '1'}
                  min="0"
                  max={editingMetric === 'sleep' ? '24' : '150000'}
                  className="input"
                  style={{ padding: '6px 12px', fontSize: 13.5, maxWidth: 130 }}
                  placeholder={editingMetric === 'sleep' ? '7.5' : '8000'}
                  value={metricInput}
                  onChange={(e) => setMetricInput(e.target.value)}
                  autoFocus
                />
                <button type="submit" className="btn btn-primary btn-sm">Save</button>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => setEditingMetric(null)}>
                  Cancel
                </button>
              </motion.form>
            )}
          </AnimatePresence>

          {dayMeta.note && (
            <button
              type="button"
              className="day-note-preview"
              onClick={() => setNoteModalOpen(true)}
            >
              <PencilLine size={13} style={{ flexShrink: 0, color: 'var(--burgundy)' }} />
              <span className="day-note-preview-text">{dayMeta.note}</span>
            </button>
          )}
        </div>

        <div className="bento-footer-bar">
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            style={{ color: 'var(--deep-wine)', paddingLeft: 4 }}
            onClick={() => onNavigate('calendar', { view: 'day', date: selectedDay })}
          >
            <Calendar size={15} />
            View agenda
            <ChevronRight size={14} />
          </button>

          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              style={{ color: 'var(--burgundy)' }}
              onClick={() => setNoteModalOpen(true)}
            >
              <PencilLine size={14} />
              Note
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              style={{ color: 'var(--burgundy)' }}
              onClick={() => onOpenQuickAdd('task', selectedDay)}
            >
              <Plus size={14} />
              Task
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              style={{ color: 'var(--burgundy)' }}
              onClick={() => onOpenQuickAdd('event', selectedDay)}
            >
              <Plus size={14} />
              Event
            </button>
          </div>
        </div>
      </section>

      {/* Empty fresh-start onboarding card */}
      {!hasAnyData ? (
        <section className="card" style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 20 }}>
          <div style={{ maxWidth: 560 }}>
            <h2 style={{ fontSize: 30, marginBottom: 6 }}>Your quiet space is ready</h2>
            <p style={{ color: 'var(--text-secondary)', fontSize: 14.5, lineHeight: 1.6 }}>
              Q Planner starts empty with zero fake data. Add your first task or habit to begin earning XP,
              or load optional sample data to preview every view immediately.
            </p>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
            <button type="button" className="btn btn-primary" onClick={() => onOpenQuickAdd('task', todayKey)}>
              <Plus size={16} />
              Add first task
            </button>
            <button type="button" className="btn btn-secondary" onClick={() => onOpenQuickAdd('habit', todayKey)}>
              <Sprout size={16} />
              Add first habit
            </button>
            <button type="button" className="btn btn-outline" onClick={loadDemoData}>
              <Sparkles size={15} />
              Load demo data
            </button>
          </div>
        </section>
      ) : (
        <>
          {/* Today's Focus Spotlight Card (matches v1.mp4 00:11) */}
          <section className="card focus-spotlight-card" aria-label="Today's focus">
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 10 }}>
              {focusTask ? (
                <>
                  <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                    <span className="eyebrow" style={{ color: 'var(--burgundy)' }}>Today's focus</span>
                    {(() => {
                      const pm = PRIORITY_LEVELS.find((p) => p.id === (focusTask.priorityLevel || (focusTask.priority ? 'high' : 'medium'))) || PRIORITY_LEVELS[1];
                      return (
                        <span className="chip" style={{ height: 22, padding: '0 9px', fontSize: 11, background: pm.bg, color: pm.color, borderColor: pm.border }}>
                          {pm.label} priority
                        </span>
                      );
                    })()}
                  </div>
                  <h2 style={{ fontSize: 'clamp(1.75rem, 2.8vw, 2.35rem)', lineHeight: 1.08 }}>
                    {focusTask.title}
                  </h2>
                  {focusTask.notes && (
                    <p style={{ fontSize: 14, color: 'var(--text-secondary)', lineHeight: 1.5, maxWidth: 460 }}>
                      {focusTask.notes}
                    </p>
                  )}
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, fontSize: 12.5, color: 'var(--text-secondary)' }}>
                    {focusTask.scheduledTime && (
                      <span className="tabular">Starts {formatTimeDisplay(focusTask.scheduledTime, settings.timeFormat)}</span>
                    )}
                    {focusTask.dueDate && (
                      <span className="tabular">Due {formatShortDate(focusTask.dueDate)}</span>
                    )}
                    {!focusTask.scheduledTime && !focusTask.dueDate && (
                      <span>Planned for {selectedDay === todayKey ? 'today' : formatShortDate(selectedDay)}</span>
                    )}
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 4 }}>
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={() => toggleTaskComplete(focusTask.id, selectedDay)}
                    >
                      <Check size={14} strokeWidth={2.5} />
                      Mark complete (+10 XP)
                    </button>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => onNavigate('daily', { date: selectedDay })}
                    >
                      See the day
                    </button>
                  </div>
                </>
              ) : upNext ? (
                <>
                  <span className="eyebrow" style={{ color: 'var(--burgundy)' }}>Today's focus</span>
                  <h2 style={{ fontSize: 'clamp(1.75rem, 2.8vw, 2.35rem)', lineHeight: 1.08 }}>
                    {upNext.title}
                  </h2>
                  <p className="tabular" style={{ fontSize: 13.5, color: 'var(--text-secondary)' }}>
                    Starts at {formatTimeDisplay(upNext.time, settings.timeFormat)}
                    {selectedDay === todayKey ? `, ${formatRelativeMinutes(getMinutesUntil(selectedDay, upNext.time, now)).toLowerCase()}` : ''}
                    {upNext.location ? ` · ${upNext.location}` : ''}
                  </p>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    style={{ marginTop: 4 }}
                    onClick={() => onNavigate('daily', { date: selectedDay })}
                  >
                    See the day
                  </button>
                </>
              ) : (
                <>
                  <span className="eyebrow">Today's focus</span>
                  <h2 style={{ fontSize: 30 }}>Everything clear for {selectedDay === todayKey ? 'today' : formatShortDate(selectedDay)}</h2>
                  <p style={{ fontSize: 14, color: 'var(--text-secondary)' }}>
                    Add a priority task or open your daily planner to set a gentle intention.
                  </p>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => onOpenQuickAdd('task', selectedDay)}
                  >
                    <Plus size={14} /> Add focus task
                  </button>
                </>
              )}
            </div>

            <div className="focus-hydration-cue">
              <div style={{ fontSize: 15, fontWeight: 600, color: 'var(--burgundy)' }}>
                Drink a glass of water
              </div>
              <p className="tabular" style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                {waterTodayCount} of {waterGoal} glasses logged so far
                {waterTodayCount < waterGoal ? ' — steady sips keep your energy calm.' : ' — goal kept for today.'}
              </p>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                style={{ color: 'var(--burgundy)', paddingLeft: 0, fontWeight: 600 }}
                onClick={() => pourWater(selectedDay, 1)}
              >
                Pour one
              </button>
            </div>
          </section>

          {/* Habits + Water Glass Two-Column Bento (exact v1.mp4 00:18 layout!) */}
          <div className="home-habits-water-grid">
            <section className="card" aria-label="Daily habits" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
                <div>
                  <h2 style={{ fontSize: 28 }}>Habits</h2>
                  <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 2 }}>
                    {habitsDoneSelected} of {habits.length} done on {selectedDay === todayKey ? 'today' : formatShortDate(selectedDay)} · +{HABIT_XP} XP each
                  </p>
                </div>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => onOpenQuickAdd('habit', selectedDay)}
                  style={{ width: 38, padding: 0 }}
                  aria-label="Add habit"
                >
                  <Plus size={18} />
                </button>
              </div>

              {habits.length === 0 ? (
                <div className="empty-state" style={{ padding: '28px 12px' }}>
                  <p style={{ fontSize: 14 }}>No habits yet. Build a gentle daily rhythm.</p>
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => onOpenQuickAdd('habit', selectedDay)}>
                    <Plus size={14} /> Add habit
                  </button>
                </div>
              ) : (
                <>
                  <div className="habit-stepper-dots" aria-hidden="true">
                    {habits.map((h, i) => {
                      const done = isHabitDoneOnDate(habitLogs, selectedDay, h.id);
                      const cat = getCategory(h.color);
                      return (
                        <React.Fragment key={h.id}>
                          <span
                            style={{
                              width: 11,
                              height: 11,
                              borderRadius: '50%',
                              background: done ? 'var(--burgundy)' : cat.bg,
                              border: `1.5px solid ${done ? 'var(--burgundy)' : cat.border}`,
                            }}
                          />
                          {i < habits.length - 1 && <span className="habit-stepper-line" />}
                        </React.Fragment>
                      );
                    })}
                  </div>

                  <div className="habit-strip-grid">
                    {habits.map((h) => {
                      const done = isHabitDoneOnDate(habitLogs, selectedDay, h.id);
                      const val = getHabitValueOnDate(habitLogs, selectedDay, h.id);
                      const goal = Math.max(1, Number(h.targetCount) || 1);
                      const pct = done ? 1 : Math.min(1, val / goal);
                      const streak = calculateHabitStreak(h.id, habitLogs, todayKey);
                      const cat = getCategory(h.color);
                      const showPop = xpPopId === h.id;

                      return (
                        <button
                          key={h.id}
                          type="button"
                          className={`habit-mini-card ${done ? 'done' : ''}`}
                          style={{ background: done ? cat.bg : 'var(--card-soft)' }}
                          onClick={() => handleHabitCardClick(h)}
                          aria-pressed={done}
                        >
                          <AnimatePresence>
                            {showPop && (
                              <motion.span
                                className="xp-pop-badge"
                                initial={{ opacity: 0, y: 8, scale: 0.88 }}
                                animate={{ opacity: 1, y: -2, scale: 1 }}
                                exit={{ opacity: 0, y: -14 }}
                                transition={{ duration: 0.28 }}
                              >
                                +{HABIT_XP} XP
                              </motion.span>
                            )}
                          </AnimatePresence>

                          <div className="habit-mini-top">
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 12, color: cat.ink }}>
                              <Flame size={13} />
                              <span className="tabular">{streak}</span>
                            </span>
                            <span
                              className={`check-circle ${done ? 'checked' : ''}`}
                              style={{ width: 19, height: 19, minWidth: 19 }}
                            >
                              {done && <Check size={11} strokeWidth={2.5} />}
                            </span>
                          </div>

                          <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 6 }}>
                            <div style={{ minWidth: 0 }}>
                              <div className="habit-mini-title">{h.title}</div>
                              <div className="habit-mini-sub tabular">
                                {done
                                  ? 'Done'
                                  : goal > 1
                                    ? `${val} of ${goal}${h.unit ? ` ${h.unit}` : ''}`
                                    : h.targetLabel || 'Tap to keep'}
                              </div>
                            </div>
                            <HabitPlantArt progress={pct} color={h.color} size={40} />
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </>
              )}
            </section>

            <WaterGlassTracker
              compact
              current={waterTodayCount}
              goal={waterGoal}
              onAdd={() => pourWater(selectedDay, 1)}
              onUndo={() => pourWater(selectedDay, -1)}
            />
          </div>

          {/* Lower 2-column bento: Top three today + Today's schedule (v1.mp4 00:19) */}
          <div className="grid-2">
            <section className="card" aria-label="Top three today">
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
                <h2 style={{ fontSize: 26 }}>Top three today</h2>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  style={{ color: 'var(--burgundy)' }}
                  onClick={() => onNavigate('daily', { date: selectedDay })}
                >
                  Open planner
                </button>
              </div>

              {topThreeTasks.length === 0 ? (
                <p style={{ color: 'var(--text-secondary)', fontSize: 14, padding: '12px 0' }}>
                  No tasks for {selectedDay === todayKey ? 'today' : formatShortDate(selectedDay)} yet.
                </p>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                  {topThreeTasks.map((t) => (
                    <div key={t.id} className="task-row">
                      <button
                        type="button"
                        className={`check-circle ${t.completed ? 'checked' : ''}`}
                        onClick={() => toggleTaskComplete(t.id, selectedDay)}
                        aria-label={t.completed ? `Mark "${t.title}" incomplete` : `Complete "${t.title}"`}
                      >
                        {t.completed && <Check size={13} strokeWidth={2.5} />}
                      </button>
                      <button
                        type="button"
                        className={`task-row-title ${t.completed ? 'done' : ''}`}
                        style={{ textAlign: 'left' }}
                        onClick={() => onEditItem({ kind: 'task', item: t })}
                      >
                        {t.title}
                      </button>
                      <button
                        type="button"
                        className="btn-icon"
                        style={{ width: 30, height: 30 }}
                        onClick={() => updateTask(t.id, { priority: !t.priority })}
                        aria-label={t.priority ? 'Remove priority' : 'Mark as priority'}
                      >
                        <Star
                          size={15}
                          fill={t.priority ? 'var(--gold)' : 'none'}
                          color={t.priority ? 'var(--gold)' : 'var(--text-muted)'}
                        />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              <form onSubmit={handleAddPriority} style={{ display: 'flex', gap: 8, marginTop: 12 }}>
                <input
                  type="text"
                  className="input"
                  style={{ borderRadius: 999, padding: '9px 16px' }}
                  placeholder="Add a priority..."
                  value={priorityDraft}
                  onChange={(e) => setPriorityDraft(e.target.value)}
                />
                <button
                  type="submit"
                  className="btn btn-primary"
                  style={{ width: 40, height: 40, padding: 0, flexShrink: 0 }}
                  aria-label="Add priority task"
                >
                  <Plus size={18} />
                </button>
              </form>
            </section>

            <section className="card" aria-label="Schedule timeline">
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
                <h2 style={{ fontSize: 26 }}>
                  {selectedDay === todayKey ? "Today's schedule" : `${formatShortDate(selectedDay)} schedule`}
                </h2>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  style={{ color: 'var(--burgundy)' }}
                  onClick={() => onNavigate('calendar', { view: 'week', date: selectedDay })}
                >
                  Open calendar
                </button>
              </div>

              {combinedSchedule.length === 0 ? (
                <div className="empty-state" style={{ padding: '24px 12px' }}>
                  <p style={{ fontSize: 14 }}>Nothing timed yet for this day.</p>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => onOpenQuickAdd('event', selectedDay)}
                  >
                    <Plus size={14} /> Add event
                  </button>
                </div>
              ) : (
                <div className="home-schedule-timeline">
                  {combinedSchedule.map((item) => {
                    const cat = getCategory(item.category);
                    return (
                      <button
                        key={`${item.kind}_${item.id}`}
                        type="button"
                        className="home-timeline-block"
                        style={{
                          background: cat.bg,
                          borderColor: cat.border,
                          borderTop: `3px solid ${cat.dot}`,
                          color: cat.ink,
                        }}
                        onClick={() => onEditItem({ kind: item.kind, item: item.raw })}
                      >
                        <div>
                          <div style={{ fontSize: 13.5, fontWeight: 600, lineHeight: 1.25 }}>{item.title}</div>
                          <div className="tabular" style={{ fontSize: 11.5, opacity: 0.86, marginTop: 3 }}>
                            {formatTimeDisplay(item.time, settings.timeFormat)}
                          </div>
                        </div>
                        {item.location && (
                          <div style={{ fontSize: 11, opacity: 0.78, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {item.location}
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </section>
          </div>
        </>
      )}

      {/* Interactive 3D 365-Day Tree for 2027 (always available on Home) */}
      <Tree365Card
        tasks={tasks}
        habitLogs={habitLogs}
        todayKey={todayKey}
        reducedMotion={Boolean(settings.reducedMotion)}
        onSelectDay={(dk) => onNavigate('daily', { date: dk })}
      />

      <QuickNoteModal
        open={noteModalOpen}
        dateKey={selectedDay}
        onClose={() => setNoteModalOpen(false)}
      />
    </motion.div>
  );
}
