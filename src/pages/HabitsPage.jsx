import React, { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Check,
  Flame,
  History,
  Minus,
  Pencil,
  Plus,
  Sprout,
  Trash2,
} from 'lucide-react';
import { HabitIcon } from '../components/HabitIcon';
import { HabitPlantArt } from '../components/HabitPlantArt';
import { QuitHabitsTab } from '../components/QuitHabitsTab';
import { WaterGlassTracker } from '../components/WaterGlassTracker';
import { usePlanner } from '../context/PlannerContext';
import { HABIT_PRESETS, getCategory } from '../utils/categories';
import {
  addDays,
  formatShortDate,
  getWeekDays,
} from '../utils/dateUtils';
import {
  HABIT_XP,
  TASK_XP,
  calculateHabitStreak,
  calculateHabitTotalDone,
  getHabitValueOnDate,
  getHabitWeekDoneCount,
  isHabitDoneOnDate,
} from '../utils/gamification';

const HEATMAP_DAYS = 140;

function getHeatColor(ratio) {
  if (ratio <= 0) return '#F7E7ED';
  if (ratio < 0.34) return '#F6CAD9';
  if (ratio < 0.67) return '#E18BAE';
  if (ratio < 1) return '#B54A7C';
  return '#7D204B';
}

export function HabitsPage({ onOpenQuickAdd, onEditItem }) {
  const {
    habits,
    habitLogs,
    dailyNotes,
    settings,
    todayKey,
    xp,
    streaks,
    addHabit,
    toggleHabitCompletion,
    setHabitProgress,
    deleteHabit,
    pourWater,
    updateSettings,
    updateHabit,
  } = usePlanner();

  const [chartRange, setChartRange] = useState('weekly'); // 'weekly' | 'monthly'
  const [expandedHistoryId, setExpandedHistoryId] = useState(null);
  const [habitsTab, setHabitsTab] = useState('build'); // 'build' | 'quit'
  const { quitHabits } = usePlanner();

  const weekDays = useMemo(
    () => getWeekDays(todayKey, settings.weekStartsOn ?? 1),
    [todayKey, settings.weekStartsOn]
  );

  const waterHabit = habits.find((h) => h.preset === 'water' || h.icon === 'droplet');
  const waterGoal = waterHabit
    ? Math.max(1, Number(waterHabit.targetCount) || 8)
    : Math.max(1, Number(settings.waterGoal) || 8);
  const currentWater = Number(dailyNotes[todayKey]?.water) || 0;

  const heatmapCells = useMemo(() => {
    const start = addDays(todayKey, -(HEATMAP_DAYS - 1));
    return Array.from({ length: HEATMAP_DAYS }, (_, i) => {
      const key = addDays(start, i);
      const entries = habitLogs[key]?.entries || {};
      const kept = habits.length > 0
        ? habits.filter((h) => entries[h.id]?.done).length
        : Object.values(entries).filter((v) => v?.done).length;
      const denom = habits.length || 1;
      const ratio = habits.length > 0 ? kept / denom : kept > 0 ? 1 : 0;
      return { key, kept, total: habits.length, ratio, isToday: key === todayKey };
    });
  }, [habits, habitLogs, todayKey]);

  const weeklyData = useMemo(
    () =>
      Array.from({ length: 7 }, (_, i) => {
        const key = addDays(todayKey, -(6 - i));
        const entries = habitLogs[key]?.entries || {};
        const done = habits.filter((h) => entries[h.id]?.done).length;
        const pct = habits.length > 0 ? Math.round((done / habits.length) * 100) : 0;
        return { label: formatShortDate(key), pct, done, total: habits.length };
      }),
    [habits, habitLogs, todayKey]
  );

  const monthlyData = useMemo(
    () =>
      Array.from({ length: 30 }, (_, i) => {
        const key = addDays(todayKey, -(29 - i));
        const entries = habitLogs[key]?.entries || {};
        const done = habits.filter((h) => entries[h.id]?.done).length;
        const pct = habits.length > 0 ? Math.round((done / habits.length) * 100) : 0;
        return { label: formatShortDate(key), pct, done, total: habits.length };
      }),
    [habits, habitLogs, todayKey]
  );

  const last14Keys = useMemo(
    () => Array.from({ length: 14 }, (_, i) => addDays(todayKey, -(13 - i))),
    [todayKey]
  );

  const handleQuickPresetAdd = (p) => {
    addHabit({
      title: p.title,
      preset: p.id,
      color: p.color,
      icon: p.icon,
      targetCount: p.targetCount,
      unit: p.unit,
      targetLabel: p.targetLabel,
      frequency: p.frequency,
    });
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
      style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-grid)' }}
    >
      {/* Header Banner */}
      <section className="page-hero">
        <div
          className="page-hero-tint"
          style={{ background: 'linear-gradient(120deg, #E2F0F4 0%, #EDF3E8 52%, #FCECF0 100%)' }}
        />
        <div className="page-hero-content">
          <h1>Habits</h1>
          <p className="page-hero-subtitle">
            Pastel daily & weekly rituals with measurable goals. +{HABIT_XP} XP per habit kept; undoing removes it.
          </p>
        </div>

        <div className="page-hero-actions">
          {habitsTab === 'build' && (
            <>
              <span className="chip" style={{ height: 36, padding: '0 14px', fontSize: 13, color: 'var(--deep-wine)' }}>
                Level {xp.level}, {xp.stageName} · <span className="tabular">{xp.totalXP} XP</span>
              </span>
              <button type="button" className="btn btn-primary btn-sm" onClick={() => onOpenQuickAdd('habit', todayKey)}>
                <Plus size={15} />
                New habit
              </button>
            </>
          )}
        </div>
      </section>

      {/* Build vs Quit Tabs (Quit habits stay completely separate from XP, normal habits & 365 tree) */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
        <div className="segmented" role="tablist" aria-label="Habit sections">
          {[
            { id: 'build', label: `Build (${habits.length})` },
            { id: 'quit', label: `Quit (${quitHabits.length})` },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={habitsTab === t.id}
              className={`segmented-btn ${habitsTab === t.id ? 'active' : ''}`}
              onClick={() => setHabitsTab(t.id)}
            >
              {habitsTab === t.id && (
                <motion.span layoutId="habitsMainTab" className="segmented-bg" transition={{ type: 'spring', stiffness: 450, damping: 34 }} />
              )}
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {habitsTab === 'quit' ? (
        <QuitHabitsTab />
      ) : (
        <>
      {/* Level/XP Card + Animated Water Glass Card */}
      <div className="habits-hero-pair">
        <section className="card" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 18 }}>
          <div>
            <div style={{ fontFamily: 'var(--font-display)', fontSize: 22, color: 'var(--burgundy)', marginBottom: 4 }}>
              Level {xp.level}, {xp.stageName}
            </div>
            <div className="xp-big-value">{xp.totalXP.toLocaleString()} XP</div>
            <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 8 }}>
              <span className="tabular">{xp.xpToNext} XP</span> to next level
            </div>
            <div className="progress-track" style={{ marginTop: 10 }}>
              <div className="progress-fill" style={{ width: `${xp.levelProgressPct}%` }} />
            </div>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            <span className="chip chip-blush">
              <Flame size={13} />
              Current streak: {streaks.currentStreak}d
            </span>
            <span className="chip chip-gold">Best: {streaks.bestStreak}d</span>
            <span className="chip chip-green">Active days: {streaks.totalActiveDays}</span>
          </div>

          <p style={{ fontSize: 12.5, color: 'var(--text-secondary)', lineHeight: 1.55 }}>
            Tasks +{TASK_XP} XP · Habits +{HABIT_XP} XP. Connected live to your Home progress and 2027 365-day tree.
          </p>
        </section>

        <WaterGlassTracker
          current={currentWater}
          goal={waterGoal}
          onAdd={() => pourWater(todayKey, 1)}
          onUndo={() => pourWater(todayKey, -1)}
          onGoalChange={(newGoal) => {
            updateSettings({ waterGoal: newGoal });
            if (waterHabit) {
              updateHabit(waterHabit.id, { targetCount: newGoal, targetLabel: `${newGoal} glasses` });
            }
          }}
        />
      </div>

      {/* Consistency Heatmap */}
      <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between', gap: 8 }}>
          <div>
            <h2 style={{ fontSize: 28 }}>Consistency</h2>
            <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 2 }}>
              Share of habits kept each day (last 20 weeks)
            </p>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 11.5, color: 'var(--text-muted)' }}>
            <span>Less</span>
            {[0, 0.25, 0.5, 0.8, 1].map((v, i) => (
              <span key={i} style={{ width: 11, height: 11, borderRadius: 3, background: getHeatColor(v), display: 'inline-block' }} />
            ))}
            <span>More</span>
          </div>
        </div>
        <div className="heatmap-scroll">
          <div className="heatmap-grid" role="img" aria-label="20 week habit consistency heatmap">
            {heatmapCells.map((cell) => (
              <span
                key={cell.key}
                className={`heatmap-cell ${cell.isToday ? 'today' : ''}`}
                style={{ background: getHeatColor(cell.ratio) }}
                title={`${formatShortDate(cell.key)}: ${cell.kept}/${cell.total} habits kept`}
              />
            ))}
          </div>
        </div>
      </section>

      {/* Weekly & Monthly Recharts v3 Charts */}
      <section className="card" aria-label="Weekly and monthly habit charts">
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 16 }}>
          <div>
            <h2 style={{ fontSize: 26 }}>
              {chartRange === 'weekly' ? 'Weekly trend (7 days)' : 'Monthly trend (30 days)'}
            </h2>
            <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 2 }}>
              Percentage of habits kept each day
            </p>
          </div>
          <div className="segmented" role="tablist" aria-label="Chart range">
            {['weekly', 'monthly'].map((rng) => (
              <button
                key={rng}
                type="button"
                role="tab"
                aria-selected={chartRange === rng}
                className={`segmented-btn ${chartRange === rng ? 'active' : ''}`}
                onClick={() => setChartRange(rng)}
              >
                {chartRange === rng && (
                  <motion.span layoutId="habitChartTabBg" className="segmented-bg" transition={{ type: 'spring', stiffness: 450, damping: 34 }} />
                )}
                {rng === 'weekly' ? 'Weekly' : 'Monthly'}
              </button>
            ))}
          </div>
        </div>

        {habits.length === 0 ? (
          <div className="empty-state" style={{ padding: '26px 12px' }}>
            <p style={{ fontSize: 14 }}>Add a habit to see your weekly and monthly charts.</p>
          </div>
        ) : (
          <div style={{ width: '100%', height: 230 }}>
            <ResponsiveContainer width="100%" height="100%">
              {chartRange === 'weekly' ? (
                <BarChart data={weeklyData} margin={{ top: 6, right: 8, left: -18, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#EEDCE3" vertical={false} />
                  <XAxis dataKey="label" tick={{ fill: '#8A7180', fontSize: 11.5 }} axisLine={{ stroke: '#EEDCE3' }} tickLine={false} />
                  <YAxis domain={[0, 100]} ticks={[0, 50, 100]} tickFormatter={(v) => `${v}%`} tick={{ fill: '#8A7180', fontSize: 11.5 }} axisLine={false} tickLine={false} />
                  <Tooltip
                    cursor={{ fill: '#FCE7EC', opacity: 0.6 }}
                    contentStyle={{ background: '#FFFBFC', border: '1px solid #EEDCE3', borderRadius: 14, fontSize: 12.5, color: '#3C2632' }}
                    formatter={(value, _name, item) => [`${value}% (${item.payload.done}/${item.payload.total})`, 'Kept']}
                  />
                  <Bar dataKey="pct" fill="#7D204B" radius={[9, 9, 4, 4]} maxBarSize={42} />
                </BarChart>
              ) : (
                <AreaChart data={monthlyData} margin={{ top: 6, right: 8, left: -18, bottom: 0 }}>
                  <defs>
                    <linearGradient id="habitAreaFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#B52C69" stopOpacity={0.28} />
                      <stop offset="95%" stopColor="#FADCE5" stopOpacity={0.04} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#EEDCE3" vertical={false} />
                  <XAxis dataKey="label" interval={4} tick={{ fill: '#8A7180', fontSize: 11 }} axisLine={{ stroke: '#EEDCE3' }} tickLine={false} />
                  <YAxis domain={[0, 100]} ticks={[0, 50, 100]} tickFormatter={(v) => `${v}%`} tick={{ fill: '#8A7180', fontSize: 11.5 }} axisLine={false} tickLine={false} />
                  <Tooltip
                    contentStyle={{ background: '#FFFBFC', border: '1px solid #EEDCE3', borderRadius: 14, fontSize: 12.5, color: '#3C2632' }}
                    formatter={(value, _name, item) => [`${value}% (${item.payload.done}/${item.payload.total})`, 'Kept']}
                  />
                  <Area type="monotone" dataKey="pct" stroke="#7D204B" strokeWidth={2.4} fill="url(#habitAreaFill)" />
                </AreaChart>
              )}
            </ResponsiveContainer>
          </div>
        )}
      </section>

      {/* Active Pastel Habit Cards with Measurable Goals, Botanical Art & Expandable History */}
      <section aria-label="Your habits">
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginBottom: 14 }}>
          <div>
            <h2 style={{ fontSize: 28 }}>Your habits</h2>
            <p style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
              {habits.filter((h) => isHabitDoneOnDate(habitLogs, todayKey, h.id)).length} of {habits.length} done today
            </p>
          </div>

          {/* Quick-add preset pills */}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {HABIT_PRESETS.filter((p) => !habits.some((h) => h.preset === p.id)).map((p) => {
              const cat = getCategory(p.color);
              return (
                <button
                  key={p.id}
                  type="button"
                  className="chip"
                  style={{ background: cat.bg, color: cat.ink, borderColor: cat.border }}
                  onClick={() => handleQuickPresetAdd(p)}
                >
                  <Plus size={12} /> {p.label}
                </button>
              );
            })}
          </div>
        </div>

        {habits.length === 0 ? (
          <div className="card empty-state">
            <div className="empty-state-icon"><Sprout size={24} /></div>
            <div className="empty-state-title">Plant your first habit</div>
            <p style={{ maxWidth: 420, fontSize: 14 }}>
              Pick a gentle preset above (water, exercise, sleep, stretching, meditation, reading) or create your own custom habit.
            </p>
            <button type="button" className="btn btn-primary" style={{ marginTop: 8 }} onClick={() => onOpenQuickAdd('habit', todayKey)}>
              <Plus size={16} /> Create custom habit
            </button>
          </div>
        ) : (
          <div className="habit-list-grid">
            {habits.map((h) => {
              const done = isHabitDoneOnDate(habitLogs, todayKey, h.id);
              const val = getHabitValueOnDate(habitLogs, todayKey, h.id);
              const goal = Math.max(1, Number(h.targetCount) || 1);
              const pct = Math.min(1, val / goal);
              const streak = calculateHabitStreak(h.id, habitLogs, todayKey);
              const total = calculateHabitTotalDone(h.id, habitLogs);
              const weekDone = getHabitWeekDoneCount(h.id, habitLogs, weekDays);
              const cat = getCategory(h.color);
              const isHistOpen = expandedHistoryId === h.id;
              const step = goal >= 20 ? 5 : goal >= 10 ? 2 : 1;

              return (
                <article
                  key={h.id}
                  className="card habit-card"
                  style={{
                    background: done ? cat.bg : 'var(--card)',
                    borderColor: done ? cat.border : 'var(--border)',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 11, minWidth: 0 }}>
                      <div
                        style={{
                          width: 40,
                          height: 40,
                          borderRadius: 13,
                          background: done ? 'rgba(255,251,252,0.85)' : cat.bg,
                          color: cat.ink,
                          border: `1px solid ${cat.border}`,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          flexShrink: 0,
                        }}
                      >
                        <HabitIcon name={h.icon} size={19} />
                      </div>
                      <div style={{ minWidth: 0 }}>
                        <h3 style={{ fontFamily: 'var(--font-sans)', fontSize: 15.5, fontWeight: 500, color: 'var(--deep-wine)' }}>
                          {h.title}
                        </h3>
                        <p style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                          {h.frequency === 'weekly'
                            ? `Weekly · ${weekDone}/${h.weeklyTarget || 3} days`
                            : `Daily · ${h.targetLabel || `${goal} ${h.unit || ''}`.trim()}`}
                        </p>
                      </div>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                      <button
                        type="button"
                        className="btn-icon"
                        style={{ width: 28, height: 28 }}
                        onClick={() => setExpandedHistoryId(isHistOpen ? null : h.id)}
                        title="14-day history"
                        aria-label={`Toggle history for ${h.title}`}
                      >
                        <History size={14} />
                      </button>
                      <button
                        type="button"
                        className="btn-icon"
                        style={{ width: 28, height: 28 }}
                        onClick={() => onEditItem({ kind: 'habit', item: h })}
                        aria-label={`Edit ${h.title}`}
                      >
                        <Pencil size={13} />
                      </button>
                      <button
                        type="button"
                        className="btn-icon"
                        style={{ width: 28, height: 28 }}
                        onClick={() => deleteHabit(h.id)}
                        aria-label={`Delete ${h.title}`}
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>

                  {/* Progress + Botanical Plant */}
                  <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 12 }}>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div className="tabular" style={{ fontSize: 12.5, color: cat.ink, fontWeight: 500, marginBottom: 6 }}>
                        {done
                          ? `Done · ${goal}${h.unit ? ` ${h.unit}` : ''}`
                          : `${val} of ${goal}${h.unit ? ` ${h.unit}` : ''}`}
                      </div>
                      <div className="progress-track" style={{ background: done ? 'rgba(255,251,252,0.72)' : 'var(--bg-secondary)' }}>
                        <div className="progress-fill" style={{ width: `${Math.round(pct * 100)}%`, background: done ? cat.dot : 'var(--burgundy)' }} />
                      </div>
                      <div style={{ display: 'flex', gap: 8, fontSize: 12, color: 'var(--text-secondary)', marginTop: 8 }}>
                        <span className="tabular" style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                          <Flame size={12} color="var(--burgundy)" /> {streak}d
                        </span>
                        <span>·</span>
                        <span className="tabular">{total} kept</span>
                      </div>
                    </div>

                    <HabitPlantArt progress={pct} color={h.color} size={48} />
                  </div>

                  {/* Stepper Controls for measurable goals + quick done toggle */}
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, paddingTop: 6, borderTop: `1px solid ${done ? 'rgba(60,38,50,0.08)' : 'var(--border)'}` }}>
                    {goal > 1 ? (
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <button
                          type="button"
                          className="btn-icon"
                          style={{ width: 30, height: 30, background: 'rgba(255,251,252,0.85)', border: '1px solid var(--border)' }}
                          onClick={() => setHabitProgress(h.id, Math.max(0, val - step), todayKey)}
                          disabled={val <= 0}
                          aria-label={`Decrease ${h.title}`}
                        >
                          <Minus size={13} />
                        </button>
                        <button
                          type="button"
                          className="btn-icon"
                          style={{ width: 30, height: 30, background: 'rgba(255,251,252,0.85)', border: '1px solid var(--border)' }}
                          onClick={() => setHabitProgress(h.id, val + step, todayKey)}
                          aria-label={`Increase ${h.title}`}
                        >
                          <Plus size={13} />
                        </button>
                      </div>
                    ) : <span />}

                    <button
                      type="button"
                      className={`btn btn-sm ${done ? 'btn-primary' : 'btn-secondary'}`}
                      onClick={() => toggleHabitCompletion(h.id, todayKey)}
                    >
                      {done && <Check size={14} strokeWidth={2.5} />}
                      {done ? 'Done · +5 XP' : 'Keep today'}
                    </button>
                  </div>

                  {/* Expandable 14-day interactive history dots */}
                  {isHistOpen && (
                    <div style={{ paddingTop: 8, borderTop: '1px solid var(--border)' }}>
                      <div style={{ fontSize: 11.5, color: 'var(--text-secondary)', marginBottom: 6 }}>
                        Last 14 days (tap any day to toggle)
                      </div>
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 5 }}>
                        {last14Keys.map((dk) => {
                          const dDone = isHabitDoneOnDate(habitLogs, dk, h.id);
                          return (
                            <button
                              key={dk}
                              type="button"
                              onClick={() => toggleHabitCompletion(h.id, dk)}
                              title={`${formatShortDate(dk)}: ${dDone ? 'Kept' : 'Missed'}`}
                              style={{
                                height: 26,
                                borderRadius: 7,
                                fontSize: 10.5,
                                fontWeight: 500,
                                background: dDone ? 'var(--burgundy)' : 'rgba(255,251,252,0.85)',
                                color: dDone ? '#FFFBFC' : 'var(--text-secondary)',
                                border: `1px solid ${dDone ? 'var(--burgundy)' : 'var(--border)'}`,
                              }}
                            >
                              {Number(dk.slice(8, 10))}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>
        </>
      )}
    </motion.div>
  );
}
