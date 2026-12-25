import React, { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Bar,
  BarChart,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ArrowDownLeft,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Download,
  Pencil,
  PiggyBank,
  Plus,
  Search,
  Trash2,
  Wallet,
  X,
} from 'lucide-react';
import { FinanceEditModal } from '../components/FinanceEditModal';
import { usePlanner } from '../context/PlannerContext';
import { useToast } from '../context/ToastContext';
import { formatShortDate } from '../utils/dateUtils';
import {
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  buildEntriesCsv,
  computeMonthlySummary,
  downloadCsvFile,
  formatINR,
  formatMonthLabel,
  getFinanceCategory,
  getMonthKey,
  shiftMonthKey,
} from '../utils/financeUtils';

export function FinancePage() {
  const {
    financeEntries,
    savingsGoals,
    settings,
    todayKey,
    updateSettings,
    addFinanceEntry,
    updateFinanceEntry,
    deleteFinanceEntry,
    addSavingsGoal,
    contributeSavingsGoal,
    deleteSavingsGoal,
  } = usePlanner();
  const { showToast } = useToast();

  const currentMonthKey = getMonthKey(todayKey);
  const [monthKey, setMonthKey] = useState(currentMonthKey);

  // Quick Entry State
  const [entryType, setEntryType] = useState('expense');
  const [amountInput, setAmountInput] = useState('');
  const [categoryInput, setCategoryInput] = useState('food');
  const [dateInput, setDateInput] = useState(todayKey);
  const [noteInput, setNoteInput] = useState('');

  // Budget Editor
  const [editingBudget, setEditingBudget] = useState(false);
  const [budgetDraft, setBudgetDraft] = useState('');

  // Ledger Filters & Edit Modal
  const [typeFilter, setTypeFilter] = useState('all'); // 'all' | 'expense' | 'income'
  const [catFilter, setCatFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [editingEntry, setEditingEntry] = useState(null);

  // Savings Goal Form
  const [addingSavings, setAddingSavings] = useState(false);
  const [savName, setSavName] = useState('');
  const [savTarget, setSavTarget] = useState('');
  const [savSaved, setSavSaved] = useState('');
  const [savDate, setSavDate] = useState('');
  const [savNote, setSavNote] = useState('');
  const [customDepositId, setCustomDepositId] = useState(null);
  const [depositDraft, setDepositDraft] = useState('');

  const monthlyBudget = useMemo(() => {
    const map = settings.monthlyBudgets && typeof settings.monthlyBudgets === 'object'
      ? settings.monthlyBudgets
      : {};
    if (monthKey in map) return Number(map[monthKey]) || 0;
    return Number(settings.defaultMonthlyBudget) || 0;
  }, [settings.monthlyBudgets, settings.defaultMonthlyBudget, monthKey]);

  const summary = useMemo(
    () => computeMonthlySummary(financeEntries, monthKey, monthlyBudget),
    [financeEntries, monthKey, monthlyBudget]
  );

  const activeCategoryOptions = entryType === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;

  const filteredEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return summary.entries.filter((e) => {
      if (typeFilter !== 'all' && e.type !== typeFilter) return false;
      if (catFilter !== 'all' && e.category !== catFilter) return false;
      if (!q) return true;
      const catLabel = getFinanceCategory(e.type, e.category).label.toLowerCase();
      return (e.note || '').toLowerCase().includes(q) || catLabel.includes(q);
    });
  }, [summary.entries, typeFilter, catFilter, searchQuery]);

  const barData = useMemo(() => {
    const rows = [
      { name: 'Income', value: summary.incomeTotal, fill: '#5B8A4E' },
      { name: 'Spent', value: summary.expenseTotal, fill: '#7D204B' },
    ];
    if (summary.budget > 0) {
      rows.unshift({ name: 'Budget', value: summary.budget, fill: '#E89AB3' });
    }
    return rows;
  }, [summary.incomeTotal, summary.expenseTotal, summary.budget]);

  const totalSavedAcrossGoals = useMemo(
    () => savingsGoals.reduce((sum, g) => sum + (Number(g.savedAmount) || 0), 0),
    [savingsGoals]
  );

  const handleSwitchType = (nextType) => {
    setEntryType(nextType);
    const list = nextType === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
    setCategoryInput(list[0].id);
  };

  const handleQuickAdd = (e) => {
    e.preventDefault();
    const num = Number(amountInput);
    if (!Number.isFinite(num) || num <= 0) {
      showToast('Enter an amount greater than ₹0', { tone: 'error' });
      return;
    }
    const created = addFinanceEntry({
      type: entryType,
      amount: num,
      category: categoryInput,
      date: dateInput || todayKey,
      note: noteInput.trim(),
    });
    if (created) {
      const targetMonth = getMonthKey(created.date);
      if (targetMonth !== monthKey) setMonthKey(targetMonth);
      showToast(
        `${formatINR(created.amount)} ${created.type === 'income' ? 'income' : 'expense'} added`,
        { tone: 'success' }
      );
      setAmountInput('');
      setNoteInput('');
    }
  };

  const handleSaveBudget = (e) => {
    e.preventDefault();
    const val = Number(budgetDraft);
    if (!Number.isFinite(val) || val < 0) {
      showToast('Enter a valid monthly budget in ₹', { tone: 'error' });
      return;
    }
    const nextMap = {
      ...(settings.monthlyBudgets && typeof settings.monthlyBudgets === 'object' ? settings.monthlyBudgets : {}),
      [monthKey]: Math.round(val),
    };
    updateSettings({ monthlyBudgets: nextMap, defaultMonthlyBudget: Math.round(val) });
    setEditingBudget(false);
    showToast(`Budget for ${formatMonthLabel(monthKey)} updated`, { tone: 'success' });
  };

  const handleExportCsv = (scope) => {
    const list = scope === 'all' ? financeEntries : summary.entries;
    if (list.length === 0) {
      showToast('No entries to export yet');
      return;
    }
    const csv = buildEntriesCsv(list);
    const filename = scope === 'all'
      ? `q-planner-finance-all-${todayKey}.csv`
      : `q-planner-finance-${monthKey}.csv`;
    downloadCsvFile(csv, filename);
    showToast(`Exported ${list.length} ${list.length === 1 ? 'entry' : 'entries'} to CSV`, { tone: 'success' });
  };

  const handleCreateSavingsGoal = (e) => {
    e.preventDefault();
    const cleanName = savName.trim();
    const target = Number(savTarget);
    const initial = Number(savSaved) || 0;
    if (!cleanName) {
      showToast('Give your savings goal a name', { tone: 'error' });
      return;
    }
    if (!Number.isFinite(target) || target <= 0) {
      showToast('Enter a target amount greater than ₹0', { tone: 'error' });
      return;
    }
    addSavingsGoal({
      name: cleanName,
      targetAmount: target,
      savedAmount: Math.max(0, initial),
      targetDate: savDate,
      note: savNote.trim(),
    });
    setSavName('');
    setSavTarget('');
    setSavSaved('');
    setSavDate('');
    setSavNote('');
    setAddingSavings(false);
    showToast(`Savings goal "${cleanName}" added`, { tone: 'success' });
  };

  const handleCustomDeposit = (e, goalId) => {
    e.preventDefault();
    const num = Number(depositDraft);
    if (!Number.isFinite(num) || num === 0) return;
    contributeSavingsGoal(goalId, num);
    setCustomDepositId(null);
    setDepositDraft('');
    showToast(`Updated savings by ${num > 0 ? '+' : ''}${formatINR(num)}`, { tone: 'success' });
  };

  return (
    <motion.div
      className="page-stack"
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -6 }}
      transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
    >
      {/* Editorial Header */}
      <section className="page-header-row">
        <div>
          <div className="eyebrow">Private money log</div>
          <h1 className="page-title">Finance</h1>
          <p className="page-subtitle">
            Manual tracking in ₹ — no bank or card details ever asked.
          </p>
        </div>

        <div className="fin-header-actions">
          <div className="fin-month-switcher">
            <button
              type="button"
              className="btn-icon"
              style={{ width: 32, height: 32 }}
              onClick={() => setMonthKey((m) => shiftMonthKey(m, -1))}
              aria-label="Previous month"
            >
              <ChevronLeft size={16} />
            </button>
            <span className="fin-month-label">{formatMonthLabel(monthKey)}</span>
            <button
              type="button"
              className="btn-icon"
              style={{ width: 32, height: 32 }}
              onClick={() => setMonthKey((m) => shiftMonthKey(m, 1))}
              aria-label="Next month"
            >
              <ChevronRight size={16} />
            </button>
          </div>

          {monthKey !== currentMonthKey && (
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => setMonthKey(currentMonthKey)}>
              This month
            </button>
          )}

          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => handleExportCsv(summary.entries.length > 0 ? 'month' : 'all')}
          >
            <Download size={14} />
            Export CSV
          </button>
        </div>
      </section>

      {/* Fast Quick Entry Bar */}
      <section className="card fin-quick-card" aria-label="Quick entry">
        <form onSubmit={handleQuickAdd} className="fin-quick-form">
          <div className="fin-type-toggle" role="group" aria-label="Entry type">
            <button
              type="button"
              className={`fin-type-btn ${entryType === 'expense' ? 'active expense' : ''}`}
              onClick={() => handleSwitchType('expense')}
            >
              Expense
            </button>
            <button
              type="button"
              className={`fin-type-btn ${entryType === 'income' ? 'active income' : ''}`}
              onClick={() => handleSwitchType('income')}
            >
              Income
            </button>
          </div>

          <div className="fin-amount-wrap">
            <span className="fin-rupee-prefix" aria-hidden="true">₹</span>
            <input
              type="number"
              min="0.01"
              step="0.01"
              className="input fin-amount-input"
              placeholder="Amount"
              aria-label="Amount in rupees"
              value={amountInput}
              onChange={(e) => setAmountInput(e.target.value)}
            />
          </div>

          <select
            className="input fin-cat-select"
            value={categoryInput}
            onChange={(e) => setCategoryInput(e.target.value)}
            aria-label="Category"
          >
            {activeCategoryOptions.map((c) => (
              <option key={c.id} value={c.id}>{c.label}</option>
            ))}
          </select>

          <input
            type="date"
            className="input fin-date-input"
            value={dateInput}
            onChange={(e) => setDateInput(e.target.value)}
            aria-label="Entry date"
          />

          <input
            type="text"
            className="input fin-note-input"
            placeholder="Note (e.g. Lunch, Metro, Freelance)"
            maxLength={240}
            value={noteInput}
            onChange={(e) => setNoteInput(e.target.value)}
            aria-label="Note"
          />

          <button type="submit" className="btn btn-primary fin-add-btn">
            <Plus size={16} />
            Add
          </button>
        </form>
      </section>

      {/* Monthly Summary KPIs & Budget */}
      <section className="fin-kpi-grid" aria-label="Monthly summary">
        <div className="card fin-kpi-card">
          <span className="focus-kpi-icon" style={{ background: '#DCE9D2', color: '#35572C' }}>
            <ArrowDownLeft size={16} />
          </span>
          <span className="tabular fin-kpi-val" style={{ color: '#35572C' }}>{formatINR(summary.incomeTotal)}</span>
          <span className="focus-kpi-sub">Income · {summary.incomeCount} {summary.incomeCount === 1 ? 'entry' : 'entries'}</span>
        </div>

        <div className="card fin-kpi-card">
          <span className="focus-kpi-icon" style={{ background: '#FADCE5', color: '#7D204B' }}>
            <ArrowUpRight size={16} />
          </span>
          <span className="tabular fin-kpi-val" style={{ color: '#7D204B' }}>{formatINR(summary.expenseTotal)}</span>
          <span className="focus-kpi-sub">Spent · {summary.expenseCount} {summary.expenseCount === 1 ? 'entry' : 'entries'}</span>
        </div>

        <div className="card fin-kpi-card">
          <span className="focus-kpi-icon" style={{ background: '#E8DFF1', color: '#523970' }}>
            <Wallet size={16} />
          </span>
          <span className="tabular fin-kpi-val" style={{ color: summary.netBalance < 0 ? '#9A2045' : 'var(--deep-wine)' }}>
            {formatINR(summary.netBalance)}
          </span>
          <span className="focus-kpi-sub">
            Net balance{summary.savingsRatePct !== null ? ` · ${summary.savingsRatePct}% saved` : ''}
          </span>
        </div>

        <div className={`card fin-kpi-card ${summary.overBudget ? 'fin-over-budget' : ''}`}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%' }}>
            <span className="focus-kpi-icon" style={{ background: summary.overBudget ? '#FDE7EC' : '#FBE4D8', color: summary.overBudget ? '#9A2045' : '#7A3D22', marginBottom: 0 }}>
              <PiggyBank size={16} />
            </span>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              style={{ height: 26, padding: '0 8px', fontSize: 11.5 }}
              onClick={() => {
                setBudgetDraft(monthlyBudget > 0 ? String(monthlyBudget) : '');
                setEditingBudget((v) => !v);
              }}
            >
              {monthlyBudget > 0 ? 'Edit budget' : 'Set budget'}
            </button>
          </div>

          {editingBudget ? (
            <form onSubmit={handleSaveBudget} className="fin-budget-form">
              <input
                type="number"
                min="0"
                step="100"
                className="input"
                style={{ height: 34, fontSize: 13 }}
                placeholder="Monthly budget (₹)"
                value={budgetDraft}
                onChange={(e) => setBudgetDraft(e.target.value)}
                autoFocus
              />
              <button type="submit" className="btn btn-primary btn-sm" style={{ height: 34 }}>
                Save
              </button>
            </form>
          ) : summary.budget > 0 ? (
            <>
              <span className="tabular fin-kpi-val" style={{ color: summary.overBudget ? '#9A2045' : 'var(--deep-wine)' }}>
                {summary.overBudget
                  ? `${formatINR(Math.abs(summary.remainingBudget))} over`
                  : `${formatINR(summary.remainingBudget)} left`}
              </span>
              <div className="goal-progress-track" style={{ height: 6, marginTop: 2 }}>
                <div
                  className="goal-progress-fill"
                  style={{
                    width: `${Math.min(100, summary.budgetUsedPct)}%`,
                    background: summary.overBudget ? '#B4234E' : summary.budgetUsedPct >= 85 ? '#C46D45' : '#5B8A4E',
                  }}
                />
              </div>
              <span className="focus-kpi-sub">
                {summary.budgetUsedPct}% of {formatINR(summary.budget)} budget
              </span>
            </>
          ) : (
            <>
              <span className="tabular fin-kpi-val" style={{ color: 'var(--text-muted)' }}>No budget</span>
              <span className="focus-kpi-sub">Set a monthly target to see what&apos;s left.</span>
            </>
          )}
        </div>
      </section>

      {/* Charts Row */}
      <section className="fin-charts-grid" aria-label="Spending charts">
        <div className="card fin-chart-card">
          <div className="eyebrow">Expenses</div>
          <h2 className="section-heading" style={{ fontSize: 22, marginTop: 2 }}>By category</h2>

          {summary.byCategory.length === 0 ? (
            <div className="fin-chart-empty">
              <p className="notes-empty-copy">Add an expense in {formatMonthLabel(monthKey)} to see your category breakdown.</p>
            </div>
          ) : (
            <div className="fin-donut-layout">
              <div className="fin-donut-wrap">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={summary.byCategory}
                      dataKey="amount"
                      nameKey="label"
                      innerRadius={52}
                      outerRadius={82}
                      paddingAngle={2}
                      stroke="none"
                    >
                      {summary.byCategory.map((item) => (
                        <Cell key={item.id} fill={item.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{
                        background: '#FFFBFC',
                        border: '1px solid #F2CAD7',
                        borderRadius: 12,
                        fontSize: 12.5,
                        color: '#48172F',
                      }}
                      formatter={(val) => formatINR(val)}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>

              <div className="fin-cat-legend">
                {summary.byCategory.map((item) => (
                  <div key={item.id} className="fin-legend-row">
                    <span className="fin-legend-dot" style={{ background: item.color }} />
                    <span className="fin-legend-label">{item.label}</span>
                    <span className="tabular fin-legend-pct">{item.pct}%</span>
                    <span className="tabular fin-legend-amt">{formatINR(item.amount)}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="card fin-chart-card">
          <div className="eyebrow">{formatMonthLabel(monthKey)}</div>
          <h2 className="section-heading" style={{ fontSize: 22, marginTop: 2 }}>Cash flow snapshot</h2>

          <div style={{ width: '100%', height: 220, marginTop: 8 }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={barData} margin={{ top: 12, right: 12, left: -12, bottom: 0 }}>
                <XAxis
                  dataKey="name"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: '#8A7180', fontSize: 12.5 }}
                />
                <YAxis
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: '#8A7180', fontSize: 11 }}
                  tickFormatter={(v) => (v >= 1000 ? `₹${Math.round(v / 1000)}k` : `₹${v}`)}
                />
                <Tooltip
                  cursor={{ fill: 'rgba(246, 183, 201, 0.16)' }}
                  contentStyle={{
                    background: '#FFFBFC',
                    border: '1px solid #F2CAD7',
                    borderRadius: 12,
                    fontSize: 12.5,
                    color: '#48172F',
                  }}
                  formatter={(val) => formatINR(val)}
                />
                <Bar dataKey="value" radius={[10, 10, 3, 3]} maxBarSize={54}>
                  {barData.map((row) => (
                    <Cell key={row.name} fill={row.fill} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      {/* Savings Goals */}
      <section className="card fin-savings-card" aria-label="Savings goals">
        <div className="focus-history-head">
          <div>
            <div className="eyebrow">Targets</div>
            <h2 className="section-heading" style={{ fontSize: 24, marginTop: 2 }}>
              Savings goals{savingsGoals.length > 0 ? ` · ${formatINR(totalSavedAcrossGoals)} saved` : ''}
            </h2>
          </div>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => setAddingSavings((v) => !v)}
          >
            {addingSavings ? <X size={14} /> : <Plus size={14} />}
            {addingSavings ? 'Cancel' : 'New goal'}
          </button>
        </div>

        {addingSavings && (
          <form onSubmit={handleCreateSavingsGoal} className="fin-savings-form">
            <input
              type="text"
              className="input"
              placeholder="Goal name (e.g. Emergency fund, Laptop)"
              maxLength={120}
              value={savName}
              onChange={(e) => setSavName(e.target.value)}
              autoFocus
            />
            <input
              type="number"
              min="1"
              step="1"
              className="input"
              placeholder="Target (₹)"
              value={savTarget}
              onChange={(e) => setSavTarget(e.target.value)}
            />
            <input
              type="number"
              min="0"
              step="1"
              className="input"
              placeholder="Saved so far (₹)"
              value={savSaved}
              onChange={(e) => setSavSaved(e.target.value)}
            />
            <input
              type="date"
              className="input"
              value={savDate}
              onChange={(e) => setSavDate(e.target.value)}
              aria-label="Target date"
            />
            <button type="submit" className="btn btn-primary btn-sm">
              Save goal
            </button>
          </form>
        )}

        {savingsGoals.length === 0 ? (
          <p className="notes-empty-copy" style={{ padding: '6px 0 4px' }}>
            Create a savings target (like an emergency fund or trip) and log deposits whenever you set money aside.
          </p>
        ) : (
          <div className="fin-savings-grid">
            {savingsGoals.map((g) => {
              const pct = Math.min(100, Math.round(((Number(g.savedAmount) || 0) / Math.max(1, Number(g.targetAmount) || 1)) * 100));
              const reached = pct >= 100;
              return (
                <div key={g.id} className="fin-sav-item">
                  <div className="fin-sav-top">
                    <div style={{ minWidth: 0 }}>
                      <div className="fin-sav-name">{g.name}</div>
                      {g.targetDate && (
                        <div className="fin-sav-date">Target: {formatShortDate(g.targetDate)}</div>
                      )}
                    </div>
                    <button
                      type="button"
                      className="btn-icon notes-delete-btn"
                      style={{ width: 26, height: 26 }}
                      onClick={() => deleteSavingsGoal(g.id)}
                      aria-label={`Delete ${g.name}`}
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>

                  <div className="goal-progress-top">
                    <span className="tabular" style={{ fontWeight: 600, color: 'var(--deep-wine)' }}>
                      {formatINR(g.savedAmount)} / {formatINR(g.targetAmount)}
                    </span>
                    <span className="tabular" style={{ fontWeight: 600, color: reached ? '#35572C' : 'var(--burgundy)' }}>
                      {pct}%
                    </span>
                  </div>

                  <div className="goal-progress-track">
                    <div
                      className="goal-progress-fill"
                      style={{ width: `${pct}%`, background: reached ? '#5B8A4E' : '#B52C69' }}
                    />
                  </div>

                  {customDepositId === g.id ? (
                    <form onSubmit={(e) => handleCustomDeposit(e, g.id)} className="fin-deposit-form">
                      <input
                        type="number"
                        step="1"
                        className="input"
                        style={{ height: 30, fontSize: 12.5, flex: 1 }}
                        placeholder="₹ amount (use - to withdraw)"
                        value={depositDraft}
                        onChange={(e) => setDepositDraft(e.target.value)}
                        autoFocus
                      />
                      <button type="submit" className="btn btn-primary btn-sm" style={{ height: 30 }}>Save</button>
                      <button type="button" className="btn btn-ghost btn-sm" style={{ height: 30 }} onClick={() => setCustomDepositId(null)}>Cancel</button>
                    </form>
                  ) : (
                    <div className="fin-deposit-row">
                      <button
                        type="button"
                        className="focus-preset-chip"
                        onClick={() => {
                          contributeSavingsGoal(g.id, 500);
                          showToast(`Added ₹500 to ${g.name}`, { tone: 'success' });
                        }}
                      >
                        +₹500
                      </button>
                      <button
                        type="button"
                        className="focus-preset-chip"
                        onClick={() => {
                          contributeSavingsGoal(g.id, 1000);
                          showToast(`Added ₹1,000 to ${g.name}`, { tone: 'success' });
                        }}
                      >
                        +₹1,000
                      </button>
                      <button
                        type="button"
                        className="focus-preset-chip"
                        onClick={() => {
                          setCustomDepositId(g.id);
                          setDepositDraft('');
                        }}
                      >
                        Custom
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Transactions Ledger */}
      <section className="card focus-history-card" aria-label="Transactions">
        <div className="focus-history-head">
          <div>
            <div className="eyebrow">{formatMonthLabel(monthKey)}</div>
            <h2 className="section-heading" style={{ fontSize: 24, marginTop: 2 }}>Transactions</h2>
          </div>

          <div className="fin-ledger-filters">
            <div className="notes-search-wrap" style={{ width: 200 }}>
              <Search size={14} className="notes-search-icon" aria-hidden="true" />
              <input
                type="text"
                className="notes-search-input"
                style={{ height: 34, fontSize: 12.5 }}
                placeholder="Search note..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                aria-label="Search transactions"
              />
            </div>

            <div className="goals-filter-pills">
              {[
                { id: 'all', label: 'All' },
                { id: 'expense', label: 'Expenses' },
                { id: 'income', label: 'Income' },
              ].map((f) => (
                <button
                  key={f.id}
                  type="button"
                  className={`goals-status-pill ${typeFilter === f.id ? 'active' : ''}`}
                  onClick={() => {
                    setTypeFilter(f.id);
                    setCatFilter('all');
                  }}
                >
                  {f.label}
                </button>
              ))}
            </div>

            <select
              className="notes-folder-select"
              style={{ height: 34 }}
              value={catFilter}
              onChange={(e) => setCatFilter(e.target.value)}
              aria-label="Filter by category"
            >
              <option value="all">All categories</option>
              {(typeFilter === 'income' ? INCOME_CATEGORIES : typeFilter === 'expense' ? EXPENSE_CATEGORIES : [...EXPENSE_CATEGORIES, ...INCOME_CATEGORIES]).map((c, idx, arr) => (
                arr.findIndex((x) => x.id === c.id) === idx && (
                  <option key={`${c.id}-${idx}`} value={c.id}>{c.label}</option>
                )
              ))}
            </select>
          </div>
        </div>

        {filteredEntries.length === 0 ? (
          <div className="focus-history-empty">
            <Wallet size={26} strokeWidth={1.5} style={{ color: 'var(--blossom-dark)' }} />
            <div className="notes-empty-title">No entries for {formatMonthLabel(monthKey)}</div>
            <p className="notes-empty-copy">
              Use the quick bar above to log an expense or income in ₹.
            </p>
          </div>
        ) : (
          <div className="focus-history-list">
            {filteredEntries.map((entry) => {
              const cat = getFinanceCategory(entry.type, entry.category);
              const isIncome = entry.type === 'income';
              return (
                <div key={entry.id} className="focus-history-row">
                  <span className="fin-entry-badge" style={{ background: cat.bg, color: cat.color }}>
                    {isIncome ? <ArrowDownLeft size={14} /> : <ArrowUpRight size={14} />}
                  </span>
                  <div className="focus-history-main">
                    <div className="focus-history-title">
                      {entry.note || cat.label}
                    </div>
                    <div className="focus-history-meta">
                      <span>{cat.label}</span>
                      <span>·</span>
                      <span>{entry.date === todayKey ? 'Today' : formatShortDate(entry.date)}</span>
                    </div>
                  </div>
                  <span className={`tabular fin-entry-amount ${isIncome ? 'income' : 'expense'}`}>
                    {isIncome ? '+' : '-'}{formatINR(entry.amount)}
                  </span>
                  <button
                    type="button"
                    className="btn-icon"
                    style={{ width: 28, height: 28 }}
                    onClick={() => setEditingEntry(entry)}
                    aria-label="Edit entry"
                  >
                    <Pencil size={13} />
                  </button>
                  <button
                    type="button"
                    className="btn-icon notes-delete-btn"
                    style={{ width: 28, height: 28 }}
                    onClick={() => deleteFinanceEntry(entry.id)}
                    aria-label="Delete entry"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <FinanceEditModal
        open={Boolean(editingEntry)}
        entry={editingEntry}
        onSave={updateFinanceEntry}
        onDelete={deleteFinanceEntry}
        onClose={() => setEditingEntry(null)}
      />
    </motion.div>
  );
}
