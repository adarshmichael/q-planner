import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Bar,
  BarChart,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  CheckCircle2,
  Clock,
  Coffee,
  Flame,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  SkipForward,
  SlidersHorizontal,
  Timer,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { usePlanner } from '../context/PlannerContext';
import { useToast } from '../context/ToastContext';
import { formatShortDate } from '../utils/dateUtils';
import {
  FOCUS_MODES,
  FOCUS_PRESETS,
  computeFocusStats,
  formatDurationLabel,
  formatTimerClock,
  getModeDurationMin,
  getNextFocusMode,
  normalizeFocusConfig,
  sortFocusSessions,
} from '../utils/focusUtils';

function playGentleChime() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    [523.25, 659.25, 783.99].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.14);
      gain.gain.setValueAtTime(0.0001, now + i * 0.14);
      gain.gain.exponentialRampToValueAtTime(0.08, now + i * 0.14 + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.14 + 0.9);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.14);
      osc.stop(now + i * 0.14 + 0.95);
    });
    setTimeout(() => ctx.close?.(), 1600);
  } catch {
    // Ignore autoplay/audio context errors gracefully
  }
}

function formatSessionTime(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

export function FocusPage() {
  const {
    focusSessions,
    tasks,
    settings,
    todayKey,
    updateSettings,
    addFocusSession,
    deleteFocusSession,
  } = usePlanner();
  const { showToast } = useToast();

  const config = useMemo(
    () => normalizeFocusConfig(settings.focusConfig),
    [settings.focusConfig]
  );

  const [mode, setMode] = useState('focus'); // 'focus' | 'shortBreak' | 'longBreak'
  const [secondsLeft, setSecondsLeft] = useState(() => getModeDurationMin('focus', config) * 60);
  const [running, setRunning] = useState(false);
  const [completedCycleCount, setCompletedCycleCount] = useState(0);
  const [intention, setIntention] = useState('');
  const [linkedTaskId, setLinkedTaskId] = useState('');
  const [zenOpen, setZenOpen] = useState(false);
  const [customOpen, setCustomOpen] = useState(false);
  const [historyFilter, setHistoryFilter] = useState('all'); // 'all' | 'focus' | 'breaks'

  const endTimeRef = useRef(null);
  const handledEndRef = useRef(false);
  const sessionStartTotalRef = useRef(getModeDurationMin('focus', config) * 60);

  const totalSecondsForMode = getModeDurationMin(mode, config) * 60;
  const stats = useMemo(
    () => computeFocusStats(focusSessions, todayKey),
    [focusSessions, todayKey]
  );

  const activeTasks = useMemo(
    () => tasks.filter((t) => !t.completed).slice(0, 40),
    [tasks]
  );

  const taskMap = useMemo(
    () => new Map(tasks.map((t) => [t.id, t.title])),
    [tasks]
  );

  const sortedHistory = useMemo(() => {
    const all = sortFocusSessions(focusSessions);
    if (historyFilter === 'focus') return all.filter((s) => s.mode === 'focus');
    if (historyFilter === 'breaks') return all.filter((s) => s.mode !== 'focus');
    return all;
  }, [focusSessions, historyFilter]);

  const updateConfig = useCallback(
    (patch) => {
      const next = normalizeFocusConfig({ ...config, ...patch });
      updateSettings({ focusConfig: next });
      return next;
    },
    [config, updateSettings]
  );

  const switchMode = useCallback(
    (nextMode, autoStart = false, cfgOverride = null) => {
      const cfg = cfgOverride || config;
      const secs = getModeDurationMin(nextMode, cfg) * 60;
      setMode(nextMode);
      setSecondsLeft(secs);
      sessionStartTotalRef.current = secs;
      handledEndRef.current = false;
      if (autoStart) {
        endTimeRef.current = Date.now() + secs * 1000;
        setRunning(true);
      } else {
        endTimeRef.current = null;
        setRunning(false);
      }
    },
    [config]
  );

  const handleTimerComplete = useCallback(() => {
    if (handledEndRef.current) return;
    handledEndRef.current = true;
    endTimeRef.current = null;
    setRunning(false);

    const mins = Math.max(1, Math.round(sessionStartTotalRef.current / 60));
    const defaultTitle = FOCUS_MODES.find((m) => m.id === mode)?.defaultTitle || 'Focus session';
    const sessionTitle =
      mode === 'focus'
        ? intention.trim() || (linkedTaskId ? taskMap.get(linkedTaskId) : '') || defaultTitle
        : defaultTitle;

    addFocusSession({
      title: sessionTitle,
      mode,
      durationMin: mins,
      date: todayKey,
      taskId: mode === 'focus' && linkedTaskId ? linkedTaskId : null,
    });

    if (config.soundEnabled) playGentleChime();

    const nextCycle = mode === 'focus' ? completedCycleCount + 1 : completedCycleCount;
    if (mode === 'focus') setCompletedCycleCount(nextCycle);
    const nextMode = getNextFocusMode(mode, nextCycle, config.sessionsBeforeLong);
    const shouldAuto = nextMode === 'focus' ? config.autoStartFocus : config.autoStartBreak;

    showToast(
      mode === 'focus'
        ? `Focus complete (${mins}m logged) — time for a gentle break`
        : 'Break finished — ready when you are',
      { tone: 'success' }
    );
    switchMode(nextMode, shouldAuto);
  }, [
    mode,
    intention,
    linkedTaskId,
    taskMap,
    addFocusSession,
    todayKey,
    config,
    completedCycleCount,
    showToast,
    switchMode,
  ]);

  // Drift-free interval using end timestamp
  useEffect(() => {
    if (!running) return undefined;
    if (!endTimeRef.current) {
      endTimeRef.current = Date.now() + secondsLeft * 1000;
    }
    const tick = () => {
      const remainingMs = endTimeRef.current - Date.now();
      if (remainingMs <= 0) {
        setSecondsLeft(0);
        handleTimerComplete();
      } else {
        setSecondsLeft(Math.ceil(remainingMs / 1000));
      }
    };
    tick();
    const id = setInterval(tick, 250);
    return () => clearInterval(id);
  }, [running, handleTimerComplete]);

  // Update browser tab title while running
  useEffect(() => {
    if (!running) {
      document.title = 'Q Planner';
      return undefined;
    }
    const label = FOCUS_MODES.find((m) => m.id === mode)?.label || 'Focus';
    document.title = `${formatTimerClock(secondsLeft)} · ${label} — Q Planner`;
    return () => {
      document.title = 'Q Planner';
    };
  }, [running, secondsLeft, mode]);

  // Keyboard shortcuts in distraction-free mode (Escape exits, Space toggles)
  useEffect(() => {
    if (!zenOpen) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') {
        setZenOpen(false);
        if (document.fullscreenElement) {
          document.exitFullscreen?.().catch(() => {});
        }
      } else if (e.key === ' ' && !['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) {
        e.preventDefault();
        setRunning((prev) => {
          if (prev) {
            if (endTimeRef.current) {
              setSecondsLeft(Math.max(0, Math.ceil((endTimeRef.current - Date.now()) / 1000)));
            }
            endTimeRef.current = null;
            return false;
          }
          handledEndRef.current = false;
          endTimeRef.current = Date.now() + secondsLeft * 1000;
          return true;
        });
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [zenOpen, secondsLeft]);

  const handleStartPause = () => {
    if (running) {
      if (endTimeRef.current) {
        setSecondsLeft(Math.max(0, Math.ceil((endTimeRef.current - Date.now()) / 1000)));
      }
      endTimeRef.current = null;
      setRunning(false);
    } else {
      handledEndRef.current = false;
      const startSecs = secondsLeft > 0 ? secondsLeft : totalSecondsForMode;
      if (secondsLeft <= 0) {
        setSecondsLeft(startSecs);
        sessionStartTotalRef.current = startSecs;
      }
      endTimeRef.current = Date.now() + startSecs * 1000;
      setRunning(true);
    }
  };

  const handleReset = () => {
    endTimeRef.current = null;
    handledEndRef.current = false;
    setRunning(false);
    setSecondsLeft(totalSecondsForMode);
    sessionStartTotalRef.current = totalSecondsForMode;
  };

  const handleLogEarly = () => {
    if (mode !== 'focus') return;
    const elapsedSec = Math.max(0, sessionStartTotalRef.current - secondsLeft);
    const elapsedMin = Math.floor(elapsedSec / 60);
    if (elapsedMin < 1) {
      showToast('Focus for at least 1 minute to log an early session');
      return;
    }
    endTimeRef.current = null;
    handledEndRef.current = false;
    setRunning(false);
    const sessionTitle =
      intention.trim() || (linkedTaskId ? taskMap.get(linkedTaskId) : '') || 'Focus session';
    addFocusSession({
      title: sessionTitle,
      mode: 'focus',
      durationMin: elapsedMin,
      date: todayKey,
      taskId: linkedTaskId || null,
    });
    const nextCycle = completedCycleCount + 1;
    setCompletedCycleCount(nextCycle);
    showToast(`Logged ${elapsedMin}m focus session`, { tone: 'success' });
    switchMode(getNextFocusMode('focus', nextCycle, config.sessionsBeforeLong), false);
  };

  const handleSkip = () => {
    const nextMode = getNextFocusMode(mode, completedCycleCount, config.sessionsBeforeLong);
    switchMode(nextMode, false);
  };

  const applyPreset = (preset) => {
    const next = updateConfig({
      focusMin: preset.focusMin,
      shortBreakMin: preset.shortBreakMin,
      longBreakMin: preset.longBreakMin,
    });
    if (!running) {
      const secs = getModeDurationMin(mode, next) * 60;
      setSecondsLeft(secs);
      sessionStartTotalRef.current = secs;
    }
    showToast(`Preset set: ${preset.label}`);
  };

  const handleCustomChange = (field, rawVal) => {
    const next = updateConfig({ [field]: rawVal });
    if (!running && (
      (field === 'focusMin' && mode === 'focus') ||
      (field === 'shortBreakMin' && mode === 'shortBreak') ||
      (field === 'longBreakMin' && mode === 'longBreak')
    )) {
      const secs = getModeDurationMin(mode, next) * 60;
      setSecondsLeft(secs);
      sessionStartTotalRef.current = secs;
    }
  };

  const toggleFullscreen = () => {
    if (document.fullscreenElement) {
      document.exitFullscreen?.().catch(() => {});
    } else {
      document.documentElement.requestFullscreen?.().catch(() => {});
    }
  };

  // Ring geometry
  const ringTotal = Math.max(1, sessionStartTotalRef.current || totalSecondsForMode);
  const progressPct = Math.max(0, Math.min(100, ((ringTotal - secondsLeft) / ringTotal) * 100));
  const ringSize = 246;
  const ringStroke = 9;
  const ringRadius = (ringSize - ringStroke) / 2;
  const ringCirc = 2 * Math.PI * ringRadius;
  const ringOffset = ringCirc - (progressPct / 100) * ringCirc;

  const modeColor =
    mode === 'shortBreak'
      ? '#5B8A4E'
      : mode === 'longBreak'
      ? '#7B5EA7'
      : '#7D204B';

  const modeSoftBg =
    mode === 'shortBreak'
      ? 'linear-gradient(150deg, #F3F8F0 0%, #FFFFFF 100%)'
      : mode === 'longBreak'
      ? 'linear-gradient(150deg, #F4EFFA 0%, #FFFFFF 100%)'
      : 'linear-gradient(150deg, #FFF1F5 0%, #FFFFFF 100%)';

  const elapsedMinNow = Math.floor(Math.max(0, ringTotal - secondsLeft) / 60);
  const modeLabel = FOCUS_MODES.find((m) => m.id === mode)?.label || 'Focus';
  const activeLabel = intention.trim() || (linkedTaskId ? taskMap.get(linkedTaskId) : '') || modeLabel;
  const cycleDotIndex = completedCycleCount % config.sessionsBeforeLong;

  return (
    <motion.div
      className="page-stack"
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -6 }}
      transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
    >
      {/* Header */}
      <section className="page-header-row">
        <div>
          <div className="eyebrow">Calm deep work</div>
          <h1 className="page-title">Focus</h1>
          <p className="page-subtitle">
            {stats.totalSessions === 0
              ? 'Pomodoro timers, custom durations, breaks, and distraction-free focus.'
              : `${formatDurationLabel(stats.todayMinutes)} today · ${stats.currentStreak}d focus streak`}
          </p>
        </div>

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => updateConfig({ soundEnabled: !config.soundEnabled })}
            aria-label={config.soundEnabled ? 'Mute completion chime' : 'Enable completion chime'}
          >
            {config.soundEnabled ? <Volume2 size={16} /> : <VolumeX size={16} />}
            {config.soundEnabled ? 'Sound on' : 'Muted'}
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => setZenOpen(true)}
          >
            <Maximize2 size={15} />
            Distraction-free
          </button>
        </div>
      </section>

      {/* Main Timer Bento */}
      <section className="focus-layout-grid">
        {/* Timer Card */}
        <div
          className="card focus-timer-card"
          style={{ background: modeSoftBg, '--focus-accent': modeColor }}
        >
          {/* Mode Tabs */}
          <div className="focus-mode-tabs" role="tablist" aria-label="Timer mode">
            {FOCUS_MODES.map((m) => (
              <button
                key={m.id}
                type="button"
                role="tab"
                aria-selected={mode === m.id}
                className={`focus-mode-pill ${mode === m.id ? 'active' : ''}`}
                style={mode === m.id ? { background: modeColor, borderColor: modeColor, color: '#FFFBFC' } : undefined}
                onClick={() => switchMode(m.id, false)}
              >
                {m.id === 'focus' ? <Timer size={13} /> : <Coffee size={13} />}
                {m.label}
              </button>
            ))}
          </div>

          {/* Intention & Task Link */}
          {mode === 'focus' && (
            <div className="focus-intent-row">
              <input
                type="text"
                className="input focus-intent-input"
                placeholder="What are you focusing on?"
                maxLength={140}
                value={intention}
                onChange={(e) => setIntention(e.target.value)}
                aria-label="Focus session intention"
              />
              {activeTasks.length > 0 && (
                <select
                  className="notes-folder-select focus-task-select"
                  value={linkedTaskId}
                  onChange={(e) => {
                    setLinkedTaskId(e.target.value);
                    if (!intention.trim() && e.target.value) {
                      setIntention(taskMap.get(e.target.value) || '');
                    }
                  }}
                  aria-label="Link a task"
                >
                  <option value="">Link task (optional)</option>
                  {activeTasks.map((t) => (
                    <option key={t.id} value={t.id}>{t.title}</option>
                  ))}
                </select>
              )}
            </div>
          )}

          {/* Circular Countdown Ring */}
          <div className="focus-ring-wrap">
            <svg width={ringSize} height={ringSize} className="focus-ring-svg" aria-hidden="true">
              <circle
                cx={ringSize / 2}
                cy={ringSize / 2}
                r={ringRadius}
                fill="none"
                stroke="rgba(125, 32, 75, 0.1)"
                strokeWidth={ringStroke}
              />
              <circle
                cx={ringSize / 2}
                cy={ringSize / 2}
                r={ringRadius}
                fill="none"
                stroke={modeColor}
                strokeWidth={ringStroke}
                strokeDasharray={ringCirc}
                strokeDashoffset={ringOffset}
                strokeLinecap="round"
                style={{ transition: 'stroke-dashoffset 250ms linear' }}
              />
            </svg>
            <div className="focus-ring-center">
              <span className="focus-ring-eyebrow">{modeLabel}</span>
              <span className="tabular focus-clock-display">{formatTimerClock(secondsLeft)}</span>
              <span className="focus-cycle-dots" aria-label={`${cycleDotIndex} of ${config.sessionsBeforeLong} sessions before long break`}>
                {Array.from({ length: config.sessionsBeforeLong }).map((_, idx) => (
                  <span
                    key={idx}
                    className={`focus-cycle-dot ${idx < cycleDotIndex ? 'done' : ''}`}
                    style={idx < cycleDotIndex ? { background: modeColor } : undefined}
                  />
                ))}
              </span>
            </div>
          </div>

          {/* Primary Controls */}
          <div className="focus-controls-row">
            <button
              type="button"
              className="btn btn-secondary btn-icon-round"
              onClick={handleReset}
              aria-label="Reset timer"
              title="Reset"
            >
              <RotateCcw size={17} />
            </button>

            <button
              type="button"
              className="btn focus-start-btn"
              style={{ background: modeColor }}
              onClick={handleStartPause}
            >
              {running ? <Pause size={18} /> : <Play size={18} />}
              {running ? 'Pause' : secondsLeft < totalSecondsForMode && secondsLeft > 0 ? 'Resume' : 'Start'}
            </button>

            <button
              type="button"
              className="btn btn-secondary btn-icon-round"
              onClick={handleSkip}
              aria-label="Skip to next phase"
              title="Skip phase"
            >
              <SkipForward size={17} />
            </button>
          </div>

          {mode === 'focus' && elapsedMinNow >= 1 && (
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={handleLogEarly}
            >
              <CheckCircle2 size={14} />
              Complete &amp; log {elapsedMinNow}m
            </button>
          )}

          {/* Presets & Custom Duration Toggle */}
          <div className="focus-presets-bar">
            {FOCUS_PRESETS.map((p) => {
              const active =
                config.focusMin === p.focusMin &&
                config.shortBreakMin === p.shortBreakMin &&
                config.longBreakMin === p.longBreakMin;
              return (
                <button
                  key={p.id}
                  type="button"
                  className={`focus-preset-chip ${active ? 'active' : ''}`}
                  onClick={() => applyPreset(p)}
                >
                  {p.label}
                </button>
              );
            })}
            <button
              type="button"
              className={`focus-preset-chip ${customOpen ? 'active' : ''}`}
              onClick={() => setCustomOpen((o) => !o)}
            >
              <SlidersHorizontal size={12} />
              Custom
            </button>
          </div>

          {customOpen && (
            <div className="focus-custom-panel">
              <div className="focus-custom-inputs">
                <label className="field">
                  <span className="field-label">Focus (min)</span>
                  <input
                    type="number"
                    min="1"
                    max="180"
                    className="input"
                    value={config.focusMin}
                    onChange={(e) => handleCustomChange('focusMin', e.target.value)}
                  />
                </label>
                <label className="field">
                  <span className="field-label">Short break</span>
                  <input
                    type="number"
                    min="1"
                    max="60"
                    className="input"
                    value={config.shortBreakMin}
                    onChange={(e) => handleCustomChange('shortBreakMin', e.target.value)}
                  />
                </label>
                <label className="field">
                  <span className="field-label">Long break</span>
                  <input
                    type="number"
                    min="1"
                    max="90"
                    className="input"
                    value={config.longBreakMin}
                    onChange={(e) => handleCustomChange('longBreakMin', e.target.value)}
                  />
                </label>
                <label className="field">
                  <span className="field-label">Long after #</span>
                  <input
                    type="number"
                    min="2"
                    max="8"
                    className="input"
                    value={config.sessionsBeforeLong}
                    onChange={(e) => handleCustomChange('sessionsBeforeLong', e.target.value)}
                  />
                </label>
              </div>
              <div className="focus-custom-toggles">
                <label className="focus-check-label">
                  <input
                    type="checkbox"
                    checked={config.autoStartBreak}
                    onChange={(e) => updateConfig({ autoStartBreak: e.target.checked })}
                  />
                  Auto-start breaks
                </label>
                <label className="focus-check-label">
                  <input
                    type="checkbox"
                    checked={config.autoStartFocus}
                    onChange={(e) => updateConfig({ autoStartFocus: e.target.checked })}
                  />
                  Auto-start next focus
                </label>
              </div>
            </div>
          )}
        </div>

        {/* Right Column: Stats & 7-day Chart */}
        <div className="focus-side-col">
          <div className="focus-kpi-grid">
            <div className="card focus-kpi-card">
              <span className="focus-kpi-icon" style={{ background: '#FADCE5', color: '#7D204B' }}>
                <Clock size={16} />
              </span>
              <span className="tabular focus-kpi-num">{formatDurationLabel(stats.todayMinutes)}</span>
              <span className="focus-kpi-sub">Today · {stats.todaySessions} {stats.todaySessions === 1 ? 'session' : 'sessions'}</span>
            </div>
            <div className="card focus-kpi-card">
              <span className="focus-kpi-icon" style={{ background: '#E8DFF1', color: '#523970' }}>
                <Timer size={16} />
              </span>
              <span className="tabular focus-kpi-num">{formatDurationLabel(stats.weekMinutes)}</span>
              <span className="focus-kpi-sub">Last 7 days · {stats.weekSessions}</span>
            </div>
            <div className="card focus-kpi-card">
              <span className="focus-kpi-icon" style={{ background: '#DCE9D2', color: '#35572C' }}>
                <CheckCircle2 size={16} />
              </span>
              <span className="tabular focus-kpi-num">{formatDurationLabel(stats.totalMinutes)}</span>
              <span className="focus-kpi-sub">All time · avg {stats.avgMinutes}m</span>
            </div>
            <div className="card focus-kpi-card">
              <span className="focus-kpi-icon" style={{ background: '#FBE4D8', color: '#7A3D22' }}>
                <Flame size={16} />
              </span>
              <span className="tabular focus-kpi-num">{stats.currentStreak}d</span>
              <span className="focus-kpi-sub">Focus streak</span>
            </div>
          </div>

          <div className="card focus-chart-card">
            <div className="focus-chart-head">
              <div>
                <div className="eyebrow">Last 7 days</div>
                <h2 className="section-heading" style={{ fontSize: 22, marginTop: 2 }}>Focus minutes</h2>
              </div>
              <span className="tabular" style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
                {stats.weekSessions} {stats.weekSessions === 1 ? 'session' : 'sessions'}
              </span>
            </div>

            <div style={{ width: '100%', height: 190, marginTop: 8 }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={stats.dailySeries} margin={{ top: 8, right: 6, left: -24, bottom: 0 }}>
                  <XAxis
                    dataKey="label"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: '#8A7180', fontSize: 12 }}
                  />
                  <YAxis
                    axisLine={false}
                    tickLine={false}
                    allowDecimals={false}
                    tick={{ fill: '#8A7180', fontSize: 11 }}
                  />
                  <Tooltip
                    cursor={{ fill: 'rgba(246, 183, 201, 0.2)' }}
                    contentStyle={{
                      background: '#FFFBFC',
                      border: '1px solid #F2CAD7',
                      borderRadius: 12,
                      fontSize: 12.5,
                      color: '#48172F',
                    }}
                    formatter={(val) => [`${val} min`, 'Focus']}
                  />
                  <Bar dataKey="minutes" radius={[8, 8, 2, 2]} maxBarSize={36}>
                    {stats.dailySeries.map((entry) => (
                      <Cell
                        key={entry.date}
                        fill={entry.isToday ? '#7D204B' : entry.minutes > 0 ? '#E89AB3' : '#F2E5EA'}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </section>

      {/* History */}
      <section className="card focus-history-card" aria-label="Focus session history">
        <div className="focus-history-head">
          <div>
            <div className="eyebrow">Log</div>
            <h2 className="section-heading" style={{ fontSize: 24, marginTop: 2 }}>Session history</h2>
          </div>

          <div className="goals-filter-pills">
            {[
              { id: 'all', label: 'All' },
              { id: 'focus', label: 'Focus' },
              { id: 'breaks', label: 'Breaks' },
            ].map((f) => (
              <button
                key={f.id}
                type="button"
                className={`goals-status-pill ${historyFilter === f.id ? 'active' : ''}`}
                onClick={() => setHistoryFilter(f.id)}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        {sortedHistory.length === 0 ? (
          <div className="focus-history-empty">
            <Timer size={26} strokeWidth={1.5} style={{ color: 'var(--blossom-dark)' }} />
            <div className="notes-empty-title">No sessions logged yet</div>
            <p className="notes-empty-copy">
              Complete a Pomodoro or log an early focus session to build your history and stats.
            </p>
          </div>
        ) : (
          <div className="focus-history-list">
            {sortedHistory.map((s) => {
              const dotColor =
                s.mode === 'shortBreak'
                  ? '#5B8A4E'
                  : s.mode === 'longBreak'
                  ? '#7B5EA7'
                  : '#7D204B';
              const modeBadge =
                s.mode === 'shortBreak'
                  ? 'Short break'
                  : s.mode === 'longBreak'
                  ? 'Long break'
                  : 'Focus';
              return (
                <div key={s.id} className="focus-history-row">
                  <span className="focus-history-dot" style={{ background: dotColor }} />
                  <div className="focus-history-main">
                    <div className="focus-history-title">{s.title}</div>
                    <div className="focus-history-meta">
                      <span>{modeBadge}</span>
                      <span>·</span>
                      <span>{s.date === todayKey ? 'Today' : formatShortDate(s.date)} {formatSessionTime(s.completedAt)}</span>
                      {s.taskId && taskMap.has(s.taskId) && (
                        <>
                          <span>·</span>
                          <span className="focus-task-chip">{taskMap.get(s.taskId)}</span>
                        </>
                      )}
                    </div>
                  </div>
                  <span className="tabular focus-history-dur">{formatDurationLabel(s.durationMin)}</span>
                  <button
                    type="button"
                    className="btn-icon notes-delete-btn"
                    style={{ width: 28, height: 28 }}
                    onClick={() => deleteFocusSession(s.id)}
                    aria-label="Delete session"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Distraction-Free Overlay */}
      <AnimatePresence>
        {zenOpen && (
          <motion.div
            className={`focus-zen-overlay mode-${mode}`}
            role="dialog"
            aria-modal="true"
            aria-label="Distraction-free focus view"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
          >
            <div className="focus-zen-top">
              <span className="focus-zen-badge">{modeLabel}</span>
              <div style={{ display: 'flex', gap: 8 }}>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm focus-zen-btn"
                  onClick={toggleFullscreen}
                  aria-label="Toggle browser fullscreen"
                >
                  <Maximize2 size={15} />
                  Fullscreen
                </button>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm focus-zen-btn"
                  onClick={() => {
                    setZenOpen(false);
                    if (document.fullscreenElement) {
                      document.exitFullscreen?.().catch(() => {});
                    }
                  }}
                >
                  <Minimize2 size={15} />
                  Exit
                </button>
              </div>
            </div>

            <div className="focus-zen-center">
              <div className="focus-zen-intention">{activeLabel}</div>

              <div className="focus-ring-wrap zen">
                <svg width={320} height={320} viewBox="0 0 246 246" className="focus-ring-svg" aria-hidden="true">
                  <circle
                    cx={123}
                    cy={123}
                    r={ringRadius}
                    fill="none"
                    stroke="rgba(255, 251, 252, 0.18)"
                    strokeWidth={8}
                  />
                  <circle
                    cx={123}
                    cy={123}
                    r={ringRadius}
                    fill="none"
                    stroke="#FADCE5"
                    strokeWidth={8}
                    strokeDasharray={ringCirc}
                    strokeDashoffset={ringOffset}
                    strokeLinecap="round"
                    style={{ transition: 'stroke-dashoffset 250ms linear' }}
                  />
                </svg>
                <div className="focus-ring-center">
                  <span className="tabular focus-zen-clock">{formatTimerClock(secondsLeft)}</span>
                  <span className="focus-zen-hint">Press Space to {running ? 'pause' : 'start'} · Esc to exit</span>
                </div>
              </div>

              <div className="focus-controls-row">
                <button
                  type="button"
                  className="focus-zen-circle-btn"
                  onClick={handleReset}
                  aria-label="Reset timer"
                >
                  <RotateCcw size={18} />
                </button>
                <button
                  type="button"
                  className="focus-zen-primary-btn"
                  onClick={handleStartPause}
                >
                  {running ? <Pause size={19} /> : <Play size={19} />}
                  {running ? 'Pause' : 'Start'}
                </button>
                <button
                  type="button"
                  className="focus-zen-circle-btn"
                  onClick={handleSkip}
                  aria-label="Skip phase"
                >
                  <SkipForward size={18} />
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
