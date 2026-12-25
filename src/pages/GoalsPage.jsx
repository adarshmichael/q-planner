import React, { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Calendar,
  Check,
  CheckCircle2,
  Pencil,
  Plus,
  RotateCcw,
  Target,
  Trash2,
  X,
} from 'lucide-react';
import { GoalModal } from '../components/GoalModal';
import { ProgressRing } from '../components/ProgressRing';
import { usePlanner } from '../context/PlannerContext';
import { getCategory } from '../utils/categories';
import { formatShortDate } from '../utils/dateUtils';
import {
  GOAL_SCOPES,
  computeGoalProgress,
  computeGoalsSummary,
  filterGoals,
  getGoalDateMeta,
} from '../utils/goalsUtils';

function GoalCard({
  goal,
  todayKey,
  onEdit,
  onDelete,
  onToggleComplete,
  onToggleMilestone,
  onAddMilestone,
  onDeleteMilestone,
  onSetProgress,
}) {
  const [msDraft, setMsDraft] = useState('');
  const [msDateDraft, setMsDateDraft] = useState('');
  const [addingMs, setAddingMs] = useState(false);

  const cat = getCategory(goal.category);
  const pct = computeGoalProgress(goal);
  const dateMeta = getGoalDateMeta(goal, todayKey);
  const msList = Array.isArray(goal.milestones) ? goal.milestones : [];
  const msDone = msList.filter((m) => m.done).length;
  const scopeLabel = GOAL_SCOPES.find((s) => s.id === goal.scope)?.label || 'Yearly';
  const showManualSlider = !goal.completed && (goal.progressMode === 'manual' || msList.length === 0);

  const handleQuickAddMs = (e) => {
    e.preventDefault();
    const clean = msDraft.trim();
    if (!clean) return;
    onAddMilestone(goal.id, clean, msDateDraft);
    setMsDraft('');
    setMsDateDraft('');
    setAddingMs(false);
  };

  return (
    <article
      className={`card goal-card ${goal.completed ? 'completed' : ''}`}
      style={{ '--goal-accent': cat.dot, '--goal-bg': cat.bg, '--goal-ink': cat.ink }}
    >
      <div className="goal-card-head">
        <div className="goal-badges-row">
          <span className="goal-scope-pill">{scopeLabel}</span>
          <span
            className="goal-cat-pill"
            style={{ background: cat.bg, color: cat.ink, borderColor: cat.border }}
          >
            <span className="goal-cat-dot" style={{ background: cat.dot }} />
            {cat.label}
          </span>
          <span className={`goal-date-pill tone-${dateMeta.tone}`}>
            <Calendar size={11} />
            {goal.targetDate ? `${formatShortDate(goal.targetDate)} · ${dateMeta.label}` : dateMeta.label}
          </span>
        </div>

        <div className="goal-card-actions">
          <button
            type="button"
            className="btn-icon"
            style={{ width: 30, height: 30 }}
            onClick={() => onToggleComplete(goal.id)}
            title={goal.completed ? 'Reopen goal' : 'Mark goal complete'}
            aria-label={goal.completed ? 'Reopen goal' : 'Mark goal complete'}
          >
            {goal.completed ? <RotateCcw size={14} /> : <CheckCircle2 size={15} />}
          </button>
          <button
            type="button"
            className="btn-icon"
            style={{ width: 30, height: 30 }}
            onClick={() => onEdit(goal)}
            title="Edit goal"
            aria-label="Edit goal"
          >
            <Pencil size={14} />
          </button>
          <button
            type="button"
            className="btn-icon notes-delete-btn"
            style={{ width: 30, height: 30 }}
            onClick={() => onDelete(goal.id)}
            title="Delete goal"
            aria-label="Delete goal"
          >
            <Trash2 size={14} />
          </button>
        </div>
      </div>

      <div>
        <h3 className="goal-card-title">{goal.title}</h3>
        {goal.description && <p className="goal-card-desc">{goal.description}</p>}
      </div>

      {/* Progress bar + percentage */}
      <div className="goal-progress-block">
        <div className="goal-progress-top">
          <span className="goal-progress-label">
            {msList.length > 0 && goal.progressMode === 'milestones'
              ? `${msDone} of ${msList.length} milestones`
              : 'Progress'}
          </span>
          <span className="tabular goal-progress-pct" style={{ color: cat.ink }}>
            {pct}%
          </span>
        </div>
        <div className="goal-progress-track">
          <motion.div
            className="goal-progress-fill"
            initial={false}
            animate={{ width: `${pct}%` }}
            transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
            style={{ background: goal.completed ? '#5B8A4E' : cat.dot }}
          />
        </div>
        {showManualSlider && (
          <input
            type="range"
            min="0"
            max="100"
            step="5"
            value={pct}
            onChange={(e) => onSetProgress(goal.id, Number(e.target.value))}
            className="goals-range"
            aria-label={`Set progress for ${goal.title}`}
          />
        )}
      </div>

      {/* Milestones */}
      <div className="goal-milestones-block">
        {msList.length > 0 && (
          <div className="goal-ms-list">
            {msList.map((m) => (
              <div key={m.id} className="goal-ms-row">
                <button
                  type="button"
                  className={`goals-ms-check ${m.done ? 'checked' : ''}`}
                  onClick={() => onToggleMilestone(goal.id, m.id)}
                  aria-label={m.done ? `Uncheck ${m.title}` : `Check ${m.title}`}
                >
                  {m.done && <Check size={11} strokeWidth={3} />}
                </button>
                <span className={`goal-ms-text ${m.done ? 'done' : ''}`}>
                  {m.title}
                </span>
                {m.targetDate && (
                  <span className="goal-ms-date">{formatShortDate(m.targetDate)}</span>
                )}
                <button
                  type="button"
                  className="goal-ms-remove"
                  onClick={() => onDeleteMilestone(goal.id, m.id)}
                  aria-label={`Remove ${m.title}`}
                >
                  <X size={12} />
                </button>
              </div>
            ))}
          </div>
        )}

        {addingMs ? (
          <form className="goal-inline-ms-form" onSubmit={handleQuickAddMs}>
            <input
              type="text"
              className="input"
              style={{ height: 32, fontSize: 12.5, flex: 1 }}
              placeholder="Milestone title..."
              maxLength={140}
              value={msDraft}
              onChange={(e) => setMsDraft(e.target.value)}
              autoFocus
            />
            <input
              type="date"
              className="input"
              style={{ height: 32, fontSize: 12, width: 132 }}
              value={msDateDraft}
              onChange={(e) => setMsDateDraft(e.target.value)}
              aria-label="Milestone target date"
            />
            <button type="submit" className="btn btn-primary btn-sm" style={{ height: 32 }}>
              Add
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              style={{ height: 32 }}
              onClick={() => {
                setAddingMs(false);
                setMsDraft('');
                setMsDateDraft('');
              }}
            >
              Cancel
            </button>
          </form>
        ) : (
          <button
            type="button"
            className="goal-add-ms-trigger"
            onClick={() => setAddingMs(true)}
          >
            <Plus size={13} />
            Add milestone
          </button>
        )}
      </div>
    </article>
  );
}

export function GoalsPage() {
  const {
    goals,
    todayKey,
    addGoal,
    updateGoal,
    toggleGoalMilestone,
    addGoalMilestone,
    deleteGoalMilestone,
    setGoalProgress,
    toggleGoalComplete,
    deleteGoal,
  } = usePlanner();

  const [scopeFilter, setScopeFilter] = useState('all'); // 'all' | 'yearly' | 'monthly' | 'weekly'
  const [statusFilter, setStatusFilter] = useState('all'); // 'all' | 'active' | 'completed'
  const [modalOpen, setModalOpen] = useState(false);
  const [editingGoal, setEditingGoal] = useState(null);
  const [createDefaultScope, setCreateDefaultScope] = useState('yearly');

  const summary = useMemo(() => computeGoalsSummary(goals, todayKey), [goals, todayKey]);
  const visibleGoals = useMemo(
    () => filterGoals(goals, { scope: scopeFilter, status: statusFilter }),
    [goals, scopeFilter, statusFilter]
  );

  const openCreateModal = (scope = scopeFilter) => {
    setEditingGoal(null);
    setCreateDefaultScope(scope === 'all' ? 'yearly' : scope);
    setModalOpen(true);
  };

  const openEditModal = (goal) => {
    setEditingGoal(goal);
    setModalOpen(true);
  };

  const handleSaveGoal = (payload) => {
    if (editingGoal) {
      updateGoal(editingGoal.id, payload);
    } else {
      addGoal(payload);
    }
  };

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
          <div className="eyebrow">Intentions &amp; milestones</div>
          <h1 className="page-title">Goals</h1>
          <p className="page-subtitle">
            {summary.total === 0
              ? 'Break yearly, monthly, and weekly intentions into clear milestones and target dates.'
              : `${summary.activeCount} active · ${summary.completedCount} completed · ${summary.avgProgress}% average progress`}
          </p>
        </div>
        <button type="button" className="btn btn-primary" onClick={() => openCreateModal()}>
          <Plus size={17} />
          New goal
        </button>
      </section>

      {/* Top Bento Summary */}
      <section className="goals-summary-grid" aria-label="Goals overview">
        <div className="card goals-overall-card">
          <ProgressRing
            size={68}
            strokeWidth={5}
            progress={summary.avgProgress}
            label={`${summary.avgProgress}%`}
          />
          <div className="goals-overall-meta">
            <div className="eyebrow">Overall progress</div>
            <div className="goals-kpi-strip">
              <div>
                <span className="tabular goals-kpi-val">{summary.activeCount}</span>
                <span className="goals-kpi-lbl">Active</span>
              </div>
              <div>
                <span className="tabular goals-kpi-val">{summary.completedCount}</span>
                <span className="goals-kpi-lbl">Done</span>
              </div>
              <div>
                <span className="tabular goals-kpi-val">{summary.dueSoonCount}</span>
                <span className="goals-kpi-lbl">Due 7d</span>
              </div>
            </div>
          </div>
        </div>

        <div className="goals-horizon-row">
          {GOAL_SCOPES.map((s) => {
            const stat = summary.byScope[s.id] || { total: 0, completed: 0, avgProgress: 0 };
            const isActive = scopeFilter === s.id;
            return (
              <button
                key={s.id}
                type="button"
                className={`card goals-horizon-card ${isActive ? 'active' : ''}`}
                onClick={() => setScopeFilter((prev) => (prev === s.id ? 'all' : s.id))}
              >
                <div className="goals-horizon-top">
                  <span className="goals-horizon-name">{s.label}</span>
                  <span className="tabular goals-horizon-count">
                    {stat.completed}/{stat.total}
                  </span>
                </div>
                <div className="goal-progress-track" style={{ height: 6 }}>
                  <div
                    className="goal-progress-fill"
                    style={{ width: `${stat.avgProgress}%`, background: isActive ? 'var(--burgundy)' : 'var(--blossom-dark)' }}
                  />
                </div>
                <span className="goals-horizon-sub">{stat.avgProgress}% avg progress</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Filters */}
      <section className="goals-filter-bar">
        <div className="goals-filter-pills" role="tablist" aria-label="Filter goals by horizon">
          {[{ id: 'all', label: 'All horizons' }, ...GOAL_SCOPES].map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={scopeFilter === tab.id}
              className={`goals-filter-pill ${scopeFilter === tab.id ? 'active' : ''}`}
              onClick={() => setScopeFilter(tab.id)}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="goals-filter-pills" aria-label="Filter goals by status">
          {[
            { id: 'all', label: 'All' },
            { id: 'active', label: 'Active' },
            { id: 'completed', label: 'Completed' },
          ].map((st) => (
            <button
              key={st.id}
              type="button"
              className={`goals-status-pill ${statusFilter === st.id ? 'active' : ''}`}
              onClick={() => setStatusFilter(st.id)}
            >
              {st.label}
            </button>
          ))}
        </div>
      </section>

      {/* Goals Grid or Empty State */}
      {visibleGoals.length === 0 ? (
        <section className="card goals-empty-card">
          <div className="notes-empty-icon-circle">
            <Target size={28} strokeWidth={1.6} />
          </div>
          <h2 className="section-heading" style={{ marginTop: 6 }}>
            {goals.length === 0 ? 'Set your first goal' : 'No goals match this filter'}
          </h2>
          <p className="page-subtitle" style={{ maxWidth: 420, textAlign: 'center' }}>
            {goals.length === 0
              ? 'Choose a yearly vision, a monthly milestone, or a focused weekly target — and track every step calmly.'
              : 'Try another horizon or status filter, or add a new goal right here.'}
          </p>
          <div className="goals-empty-actions">
            {goals.length === 0 ? (
              <>
                <button type="button" className="btn btn-primary" onClick={() => openCreateModal('yearly')}>
                  <Plus size={15} /> Yearly goal
                </button>
                <button type="button" className="btn btn-secondary" onClick={() => openCreateModal('monthly')}>
                  <Plus size={15} /> Monthly goal
                </button>
                <button type="button" className="btn btn-secondary" onClick={() => openCreateModal('weekly')}>
                  <Plus size={15} /> Weekly goal
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => {
                    setScopeFilter('all');
                    setStatusFilter('all');
                  }}
                >
                  Clear filters
                </button>
                <button type="button" className="btn btn-primary" onClick={() => openCreateModal()}>
                  <Plus size={15} /> New goal
                </button>
              </>
            )}
          </div>
        </section>
      ) : (
        <section className="goals-grid" aria-label="Goals list">
          {visibleGoals.map((goal) => (
            <GoalCard
              key={goal.id}
              goal={goal}
              todayKey={todayKey}
              onEdit={openEditModal}
              onDelete={deleteGoal}
              onToggleComplete={toggleGoalComplete}
              onToggleMilestone={toggleGoalMilestone}
              onAddMilestone={addGoalMilestone}
              onDeleteMilestone={deleteGoalMilestone}
              onSetProgress={setGoalProgress}
            />
          ))}
        </section>
      )}

      <GoalModal
        open={modalOpen}
        editing={editingGoal}
        defaultScope={createDefaultScope}
        onSave={handleSaveGoal}
        onDelete={deleteGoal}
        onClose={() => {
          setModalOpen(false);
          setEditingGoal(null);
        }}
      />
    </motion.div>
  );
}
