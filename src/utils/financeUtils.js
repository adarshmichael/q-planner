// Finance helpers, INR formatting, monthly summaries, savings goals & CSV export (browser + Node safe)

export const EXPENSE_CATEGORIES = [
  { id: 'food', label: 'Food & Dining', color: '#C46D45', bg: '#FBE4D8' },
  { id: 'groceries', label: 'Groceries', color: '#5B8A4E', bg: '#DCE9D2' },
  { id: 'transport', label: 'Transport', color: '#4A89AD', bg: '#DCECF5' },
  { id: 'bills', label: 'Bills & Rent', color: '#7B5EA7', bg: '#E8DFF1' },
  { id: 'shopping', label: 'Shopping', color: '#B52C69', bg: '#FADCE5' },
  { id: 'health', label: 'Health', color: '#3A7D7C', bg: '#D8EFEF' },
  { id: 'learning', label: 'Books & Learning', color: '#8C5E3C', bg: '#F4E8DE' },
  { id: 'entertainment', label: 'Fun & Outings', color: '#9A4D7E', bg: '#F4DFEC' },
  { id: 'other', label: 'Other', color: '#8A7180', bg: '#EFE7EB' },
];

export const INCOME_CATEGORIES = [
  { id: 'salary', label: 'Salary', color: '#35572C', bg: '#DCE9D2' },
  { id: 'freelance', label: 'Freelance', color: '#4A89AD', bg: '#DCECF5' },
  { id: 'gift', label: 'Gift', color: '#B52C69', bg: '#FADCE5' },
  { id: 'refund', label: 'Refund', color: '#7B5EA7', bg: '#E8DFF1' },
  { id: 'other', label: 'Other income', color: '#8A7180', bg: '#EFE7EB' },
];

const EXPENSE_MAP = new Map(EXPENSE_CATEGORIES.map((c) => [c.id, c]));
const INCOME_MAP = new Map(INCOME_CATEGORIES.map((c) => [c.id, c]));
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const MONTH_RE = /^\d{4}-\d{2}$/;

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

export function getFinanceCategory(type, categoryId) {
  const map = type === 'income' ? INCOME_MAP : EXPENSE_MAP;
  return map.get(categoryId) || map.get('other');
}

function roundMoney(value) {
  const num = Number(value);
  if (!Number.isFinite(num)) return 0;
  return Math.round(num * 100) / 100;
}

export function formatINR(amount) {
  const safe = roundMoney(amount);
  const abs = Math.abs(safe);
  const hasDecimals = Math.abs(abs - Math.round(abs)) > 0.001;
  try {
    const formatted = new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      minimumFractionDigits: hasDecimals ? 2 : 0,
      maximumFractionDigits: hasDecimals ? 2 : 0,
    }).format(abs);
    return safe < 0 ? `-${formatted}` : formatted;
  } catch {
    return `${safe < 0 ? '-' : ''}₹${hasDecimals ? abs.toFixed(2) : Math.round(abs)}`;
  }
}

export function getMonthKey(dateKey) {
  if (DATE_RE.test(dateKey || '')) return dateKey.slice(0, 7);
  if (MONTH_RE.test(dateKey || '')) return dateKey;
  return new Date().toISOString().slice(0, 7);
}

export function shiftMonthKey(monthKey, delta) {
  const base = MONTH_RE.test(monthKey || '') ? monthKey : new Date().toISOString().slice(0, 7);
  const [yStr, mStr] = base.split('-');
  const date = new Date(Date.UTC(Number(yStr), Number(mStr) - 1 + delta, 1));
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}`;
}

export function formatMonthLabel(monthKey) {
  const base = MONTH_RE.test(monthKey || '') ? monthKey : new Date().toISOString().slice(0, 7);
  const [yStr, mStr] = base.split('-');
  const idx = Math.max(0, Math.min(11, Number(mStr) - 1));
  return `${MONTH_NAMES[idx]} ${yStr}`;
}

export function normalizeFinanceEntry(raw, fallbackId) {
  const nowIso = new Date().toISOString();
  const type = raw?.type === 'income' ? 'income' : 'expense';
  const amount = Math.max(0, Math.min(100000000, roundMoney(raw?.amount)));
  const map = type === 'income' ? INCOME_MAP : EXPENSE_MAP;
  const category = map.has(raw?.category) ? raw.category : 'other';
  const date = DATE_RE.test(raw?.date || '') ? raw.date : nowIso.slice(0, 10);
  const note = String(raw?.note ?? '').trim().slice(0, 240);

  return {
    id: String(raw?.id || fallbackId),
    type,
    amount,
    category,
    date,
    note,
    createdAt: raw?.createdAt || nowIso,
    updatedAt: raw?.updatedAt || raw?.createdAt || nowIso,
  };
}

export function normalizeSavingsGoal(raw, fallbackId) {
  const nowIso = new Date().toISOString();
  const name = String(raw?.name ?? '').trim().slice(0, 120) || 'Savings goal';
  const targetAmount = Math.max(1, Math.min(1000000000, roundMoney(raw?.targetAmount || 1000)));
  const savedAmount = Math.max(0, Math.min(1000000000, roundMoney(raw?.savedAmount || 0)));
  const targetDate = DATE_RE.test(raw?.targetDate || '') ? raw.targetDate : '';
  const note = String(raw?.note ?? '').trim().slice(0, 200);

  return {
    id: String(raw?.id || fallbackId),
    name,
    targetAmount,
    savedAmount,
    targetDate,
    note,
    createdAt: raw?.createdAt || nowIso,
    updatedAt: raw?.updatedAt || raw?.createdAt || nowIso,
  };
}

export function sortFinanceEntries(entries = []) {
  return [...entries].sort((a, b) => {
    if (a.date !== b.date) return String(b.date || '').localeCompare(String(a.date || ''));
    const ta = a.updatedAt ? Date.parse(a.updatedAt) || 0 : 0;
    const tb = b.updatedAt ? Date.parse(b.updatedAt) || 0 : 0;
    return tb - ta;
  });
}

export function computeMonthlySummary(entries = [], monthKey, monthlyBudget = 0) {
  const inMonth = entries.filter((e) => e && getMonthKey(e.date) === monthKey);
  let incomeTotal = 0;
  let expenseTotal = 0;
  let incomeCount = 0;
  let expenseCount = 0;

  const expTotals = new Map();
  const expCounts = new Map();
  const incTotals = new Map();
  const incCounts = new Map();

  for (const e of inMonth) {
    const amt = roundMoney(e.amount);
    if (amt <= 0) continue;
    if (e.type === 'income') {
      incomeTotal += amt;
      incomeCount += 1;
      incTotals.set(e.category, (incTotals.get(e.category) || 0) + amt);
      incCounts.set(e.category, (incCounts.get(e.category) || 0) + 1);
    } else {
      expenseTotal += amt;
      expenseCount += 1;
      expTotals.set(e.category, (expTotals.get(e.category) || 0) + amt);
      expCounts.set(e.category, (expCounts.get(e.category) || 0) + 1);
    }
  }

  incomeTotal = roundMoney(incomeTotal);
  expenseTotal = roundMoney(expenseTotal);
  const netBalance = roundMoney(incomeTotal - expenseTotal);
  const budget = Math.max(0, roundMoney(monthlyBudget));
  const remainingBudget = budget > 0 ? roundMoney(budget - expenseTotal) : null;
  const budgetUsedPct = budget > 0 ? Math.round((expenseTotal / budget) * 100) : 0;
  const overBudget = budget > 0 && expenseTotal > budget;
  const savingsRatePct = incomeTotal > 0 ? Math.round(((incomeTotal - expenseTotal) / incomeTotal) * 100) : null;

  const byCategory = Array.from(expTotals.entries())
    .map(([id, amount]) => {
      const meta = getFinanceCategory('expense', id);
      const rounded = roundMoney(amount);
      return {
        id,
        label: meta.label,
        color: meta.color,
        bg: meta.bg,
        amount: rounded,
        count: expCounts.get(id) || 0,
        pct: expenseTotal > 0 ? Math.round((rounded / expenseTotal) * 100) : 0,
      };
    })
    .sort((a, b) => b.amount - a.amount);

  const incomeByCategory = Array.from(incTotals.entries())
    .map(([id, amount]) => {
      const meta = getFinanceCategory('income', id);
      const rounded = roundMoney(amount);
      return {
        id,
        label: meta.label,
        color: meta.color,
        bg: meta.bg,
        amount: rounded,
        count: incCounts.get(id) || 0,
        pct: incomeTotal > 0 ? Math.round((rounded / incomeTotal) * 100) : 0,
      };
    })
    .sort((a, b) => b.amount - a.amount);

  return {
    monthKey,
    entries: sortFinanceEntries(inMonth),
    incomeTotal,
    expenseTotal,
    netBalance,
    budget,
    remainingBudget,
    budgetUsedPct,
    overBudget,
    savingsRatePct,
    incomeCount,
    expenseCount,
    byCategory,
    incomeByCategory,
  };
}

// RFC-4180 cell escaping + spreadsheet formula injection defense
function escapeCsvCell(value) {
  let str = String(value ?? '');
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildEntriesCsv(entries = []) {
  const sorted = sortFinanceEntries(entries);
  const header = ['Date', 'Type', 'Category', 'Amount (INR)', 'Note'];
  const rows = sorted.map((e) => {
    const cat = getFinanceCategory(e.type, e.category);
    return [
      escapeCsvCell(e.date),
      escapeCsvCell(e.type === 'income' ? 'Income' : 'Expense'),
      escapeCsvCell(cat.label),
      roundMoney(e.amount).toFixed(2),
      escapeCsvCell(e.note || ''),
    ].join(',');
  });
  return [header.join(','), ...rows].join('\n');
}

export function downloadCsvFile(csvText, filename = 'q-planner-finance.csv') {
  const blob = new Blob([`\uFEFF${csvText}`], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
