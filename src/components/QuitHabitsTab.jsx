import React, { useMemo, useState } from 'react';
import {
  Award,
  ChevronLeft,
  ChevronRight,
  Feather,
  HeartHandshake,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { ConfirmModal } from './ConfirmModal';
import { QuitHabitModal } from './QuitHabitModal';
import { usePlanner } from '../context/PlannerContext';
import { useToast } from '../context/ToastContext';
import {
  formatMonthTitle,
  formatShortDate,
  getMonthGrid,
} from '../utils/dateUtils';
import { computeQuitStats } from '../utils/quitHabits';

function QuitHistoryCalendar({ startDate, slipSet, todayKey, weekStartsOn = 1 }) {
  const [viewMonth, setViewMonth] = useState(() => ({
    year: Number(todayKey.slice(0, 4)),
    month: Number(todayKey.slice(5, 7)) - 1,
  }));

  const grid = useMemo(
    () => getMonthGrid(viewMonth.year, viewMonth.month, weekStartsOn),
    [viewMonth.year, viewMonth.month, weekStartsOn]
  );
  const labels = weekStartsOn === 1 ? ['M', 'T', 'W', 'T', 'F', 'S', 'S'] : ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

  const shiftMonth = (delta) => {
    setViewMonth((prev) => {
      const d = new Date(prev.year, prev.month + delta, 1);
      return { year: d.getFullYear(), month: d.getMonth() };
    });
  };

  return (
    <div className="quit-cal-wrap">
      <div className="quit-cal-head">
        <span style={{ fontSize: 13, fontWeight: 500, color: 'var(--deep-wine)' }}>
          {formatMonthTitle(viewMonth.year, viewMonth.month)}
        </span>
        <div style={{ display: 'flex', gap: 4 }}>
          <button type="button" className="btn-icon" style={{ width: 26, height: 26 }} onClick={() => shiftMonth(-1)} aria-label="Previous month">
            <ChevronLeft size={14} />
          </button>
          <button type="button" className="btn-icon" style={{ width: 26, height: 26 }} onClick={() => shiftMonth(1)} aria-label="Next month">
            <ChevronRight size={14} />
          </button>
        </div>
      </div>

      <div className="quit-cal-grid labels">
        {labels.map((l, i) => (
          <span key={i} className="quit-cal-label">{l}</span>
        ))}
      </div>

      <div className="quit-cal-grid">
        {grid.map((cell) => {
          const isSlip = slipSet.has(cell.key);
          const isToday = cell.key === todayKey;
          const isStart = cell.key === startDate;
          const isClean = !isSlip && cell.key >= startDate && cell.key <= todayKey;

          return (
            <span
              key={cell.key}
              className={[
                'quit-cal-cell',
                !cell.inMonth ? 'muted' : '',
                isClean ? 'clean' : '',
                isSlip ? 'slip' : '',
                isStart ? 'start' : '',
                isToday ? 'today' : '',
              ].filter(Boolean).join(' ')}
              title={`${formatShortDate(cell.key)}${isStart ? ' (Start)' : ''}${isSlip ? ' — Slip logged' : isClean ? ' — Steady day' : ''}`}
            >
              {cell.dayNum}
            </span>
          );
        })}
      </div>

      <div className="quit-cal-legend">
        <span><i className="quit-dot clean" /> Steady</span>
        <span><i className="quit-dot slip" /> Slip</span>
        <span><i className="quit-dot start" /> Start</span>
      </div>
    </div>
  );
}

export function QuitHabitsTab() {
  const {
    quitHabits,
    settings,
    todayKey,
    addQuitHabit,
    updateQuitHabit,
    deleteQuitHabit,
    logQuitSlip,
  } = usePlanner();
  const { showToast } = useToast();

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [slipConfirmTarget, setSlipConfirmTarget] = useState(null);

  const handleSave = (payload) => {
    if (editing) {
      updateQuitHabit(editing.id, payload);
      showToast('Quit habit updated', { tone: 'success' });
    } else {
      addQuitHabit(payload);
      showToast('Quit habit added — one gentle day at a time', { tone: 'success' });
    }
    setEditing(null);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-grid)' }}>
      {/* Calm editorial intro */}
      <section className="card" style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 16, background: 'linear-gradient(125deg, #FFFBFC 45%, #F8EFF4 100%)' }}>
        <div style={{ maxWidth: 600 }}>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 7, fontSize: 12, fontWeight: 500, color: 'var(--burgundy)', marginBottom: 4 }}>
            <Feather size={14} /> Private, separate space
          </div>
          <h2 style={{ fontSize: 28 }}>Habits to let go of</h2>
          <p style={{ fontSize: 13.5, color: 'var(--text-secondary)', lineHeight: 1.55, marginTop: 4 }}>
            Progress isn't always linear. Quit habits stay completely separate from XP, normal habits, and the 365-day tree so you can focus on kindness and steady change.
          </p>
        </div>

        <button
          type="button"
          className="btn btn-primary btn-sm"
          onClick={() => {
            setEditing(null);
            setModalOpen(true);
          }}
        >
          <Plus size={15} /> Add quit habit
        </button>
      </section>

      {quitHabits.length === 0 ? (
        <div className="card empty-state">
          <div className="empty-state-icon">
            <HeartHandshake size={24} />
          </div>
          <div className="empty-state-title">Nothing here yet</div>
          <p style={{ maxWidth: 420, fontSize: 14 }}>
            When you're ready, add a habit you'd like to step away from along with your personal reason. Every steady day counts.
          </p>
          <button
            type="button"
            className="btn btn-primary"
            style={{ marginTop: 8 }}
            onClick={() => {
              setEditing(null);
              setModalOpen(true);
            }}
          >
            <Plus size={16} /> Start one gently
          </button>
        </div>
      ) : (
        <div className="quit-cards-grid">
          {quitHabits.map((qh) => {
            const stats = computeQuitStats(qh, todayKey);
            const alreadySlippedToday = stats.slipSet.has(todayKey);

            return (
              <article key={qh.id} className="card quit-card">
                <div className="quit-card-top">
                  <div style={{ minWidth: 0 }}>
                    <h3 style={{ fontSize: 27, lineHeight: 1.1 }}>{qh.title}</h3>
                    <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', marginTop: 4 }}>
                      Started {formatShortDate(qh.startDate)} ·{' '}
                      <span className="tabular">Best streak: {stats.bestStreak} {stats.bestStreak === 1 ? 'day' : 'days'}</span>
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 2 }}>
                    <button
                      type="button"
                      className="btn-icon"
                      style={{ width: 30, height: 30 }}
                      onClick={() => {
                        setEditing(qh);
                        setModalOpen(true);
                      }}
                      aria-label={`Edit ${qh.title}`}
                    >
                      <Pencil size={14} />
                    </button>
                    <button
                      type="button"
                      className="btn-icon"
                      style={{ width: 30, height: 30 }}
                      onClick={() => deleteQuitHabit(qh.id)}
                      aria-label={`Delete ${qh.title}`}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>

                <div className="quit-body-grid">
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 14, minWidth: 0 }}>
                    {/* Big current count */}
                    <div className="quit-counter-box">
                      <div>
                        <div className="quit-big-num tabular">{stats.daysSinceLastSlip}</div>
                        <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
                          {stats.isFutureStart
                            ? `Begins ${formatShortDate(qh.startDate)}`
                            : stats.daysSinceLastSlip === 0
                              ? 'Fresh start today'
                              : `${stats.daysSinceLastSlip === 1 ? 'day' : 'days'} since last slip`}
                        </div>
                      </div>

                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => setSlipConfirmTarget(qh)}
                        disabled={alreadySlippedToday}
                        title={alreadySlippedToday ? 'Slip already noted for today — be kind to yourself' : 'Log a slip and begin again gently'}
                      >
                        <RotateCcw size={14} />
                        {alreadySlippedToday ? 'Logged today' : 'I slipped'}
                      </button>
                    </div>

                    {/* Personal reason */}
                    {qh.reason && (
                      <div className="quit-reason-box">
                        <div className="eyebrow" style={{ marginBottom: 4, color: 'var(--burgundy)' }}>Why I'm letting this go</div>
                        <p style={{ fontSize: 13.5, color: 'var(--text)', lineHeight: 1.55 }}>{qh.reason}</p>
                      </div>
                    )}

                    {/* Next milestone progress */}
                    <div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5, color: 'var(--text-secondary)', marginBottom: 6 }}>
                        <span>
                          {stats.nextMilestone
                            ? `Next milestone: ${stats.nextMilestone.label}`
                            : 'All milestones reached (90+ days)'}
                        </span>
                        <span className="tabular">{stats.nextMilestonePct}%</span>
                      </div>
                      <div className="progress-track">
                        <div
                          className={`progress-fill ${!stats.nextMilestone ? 'gold' : ''}`}
                          style={{ width: `${stats.nextMilestonePct}%` }}
                        />
                      </div>
                    </div>

                    {/* 1, 3, 7, 30, 90 day milestones */}
                    <div className="quit-milestones-row">
                      {stats.milestones.map((m) => (
                        <span
                          key={m.days}
                          className={`quit-milestone-chip ${m.reached ? 'reached' : m.achievedEver ? 'ever' : ''}`}
                          title={m.reached ? `${m.note} — Reached!` : m.achievedEver ? `${m.note} — Reached before` : m.note}
                        >
                          <Award size={12} />
                          {m.label}
                        </span>
                      ))}
                    </div>

                    {qh.notes && (
                      <p style={{ fontSize: 12.5, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                        {qh.notes}
                      </p>
                    )}
                  </div>

                  {/* Interactive monthly calendar history */}
                  <QuitHistoryCalendar
                    startDate={qh.startDate}
                    slipSet={stats.slipSet}
                    todayKey={todayKey}
                    weekStartsOn={settings.weekStartsOn ?? 1}
                  />
                </div>
              </article>
            );
          })}
        </div>
      )}

      <QuitHabitModal
        open={modalOpen}
        editing={editing}
        onSave={handleSave}
        onDelete={deleteQuitHabit}
        onClose={() => {
          setModalOpen(false);
          setEditing(null);
        }}
      />

      <ConfirmModal
        open={Boolean(slipConfirmTarget)}
        title="Begin again gently?"
        message={`A slip doesn't erase your progress on "${slipConfirmTarget?.title || ''}". Logging today restarts your current count, while keeping your full calendar history and best streak intact.`}
        confirmLabel="Log slip & restart"
        cancelLabel="Cancel"
        tone="primary"
        onConfirm={() => {
          if (slipConfirmTarget) logQuitSlip(slipConfirmTarget.id, todayKey);
          setSlipConfirmTarget(null);
        }}
        onCancel={() => setSlipConfirmTarget(null)}
      />
    </div>
  );
}
