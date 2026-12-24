// Q Planner — Yearly Planner Catalog, Categories & Real CSS Paper Styles (Phase 6)

export const PLANNER_MONTHS = [
  { index: 0, short: 'Jan', full: 'January' },
  { index: 1, short: 'Feb', full: 'February' },
  { index: 2, short: 'Mar', full: 'March' },
  { index: 3, short: 'Apr', full: 'April' },
  { index: 4, short: 'May', full: 'May' },
  { index: 5, short: 'Jun', full: 'June' },
  { index: 6, short: 'Jul', full: 'July' },
  { index: 7, short: 'Aug', full: 'August' },
  { index: 8, short: 'Sept', full: 'September' },
  { index: 9, short: 'Oct', full: 'October' },
  { index: 10, short: 'Nov', full: 'November' },
  { index: 11, short: 'Dec', full: 'December' },
];

export const PAPER_STYLES = [
  { id: 'blank', label: 'Blank ivory' },
  { id: 'lined', label: 'Lined paper' },
  { id: 'wide-lined', label: 'Wide lined' },
  { id: 'grid', label: 'Fine grid' },
  { id: 'dot', label: 'Dot grid' },
  { id: 'cornell', label: 'Cornell notes' },
  { id: 'checklist', label: 'Checklist' },
  { id: 'two-col', label: 'Two column' },
  { id: 'finance', label: 'Finance ledger' },
  { id: 'meal', label: 'Meal log' },
  { id: 'schedule', label: 'Schedule block' },
  { id: 'reflection', label: 'Reflection journal' },
];

export const YEARLY_CATEGORIES = [
  { id: 'yearly', label: 'Yearly', color: 'blush' },
  { id: 'finance', label: 'Finance', color: 'gold' },
  { id: 'nutrition', label: 'Nutrition', color: 'green' },
  { id: 'personal', label: 'Personal', color: 'lavender' },
  { id: 'productivity', label: 'Productivity', color: 'sky' },
];

// Built-in templates (all real, openable, editable, searchable, and persisted per year + month)
export const BUILT_IN_PAGES = [
  // Yearly
  { id: 'yearly_key_dates', category: 'yearly', title: 'Key dates', paperStyle: 'lined', hint: 'Birthdays, anniversaries, trips & milestones', monthScoped: false },
  { id: 'yearly_goals', category: 'yearly', title: 'Yearly goals', paperStyle: 'checklist', hint: 'Intentions and steps for the year', monthScoped: false },
  { id: 'yearly_review', category: 'yearly', title: 'Yearly review', paperStyle: 'reflection', hint: 'Wins, lessons, highlights & what changed', monthScoped: false },
  { id: 'yearly_overview', category: 'yearly', title: 'Jan to Dec overview', paperStyle: 'grid', hint: 'Big-picture seasonal themes and plans', monthScoped: false },

  // Finance
  { id: 'fin_overview', category: 'finance', title: 'Finance overview', paperStyle: 'finance', hint: 'Income, fixed bills, goals & snapshots', monthScoped: false },
  { id: 'fin_monthly', category: 'finance', title: 'Monthly money', paperStyle: 'finance', hint: 'Monthly budget, in/out & balance log', monthScoped: true },
  { id: 'fin_weekly', category: 'finance', title: 'Weekly money', paperStyle: 'finance', hint: 'Everyday spending & mindful check-ins', monthScoped: true },
  { id: 'fin_debt', category: 'finance', title: 'Debt payoff tracker', paperStyle: 'finance', hint: 'Balances, payments & progress notes', monthScoped: false },
  { id: 'fin_savings', category: 'finance', title: 'Savings tracker', paperStyle: 'checklist', hint: 'Emergency fund, travel & wishlist goals', monthScoped: false },

  // Nutrition
  { id: 'nut_food_log', category: 'nutrition', title: 'Daily food log', paperStyle: 'meal', hint: 'Breakfast, lunch, dinner & how you felt', monthScoped: true },
  { id: 'nut_meals_hydration', category: 'nutrition', title: 'Meals and hydration', paperStyle: 'meal', hint: 'Weekly meal ideas, groceries & water notes', monthScoped: true },
  { id: 'nut_chart', category: 'nutrition', title: 'Nutrition chart', paperStyle: 'grid', hint: 'Habits, patterns & energy observations', monthScoped: true },
  { id: 'nut_fitness', category: 'nutrition', title: 'Fitness log', paperStyle: 'schedule', hint: 'Workouts, walks, stretching & recovery', monthScoped: true },

  // Personal
  { id: 'per_contacts', category: 'personal', title: 'Contacts and websites', paperStyle: 'two-col', hint: 'Doctors, studios, bookmarks & handy links', monthScoped: false },
  { id: 'per_important', category: 'personal', title: 'Important information', paperStyle: 'lined', hint: 'Addresses, memberships & non-secret details', monthScoped: false },
  { id: 'per_notes', category: 'personal', title: 'Personal notes', paperStyle: 'dot', hint: 'Quiet thoughts, books, gift ideas & lists', monthScoped: true },
  { id: 'per_deliveries', category: 'personal', title: 'Delivery tracker', paperStyle: 'checklist', hint: 'Orders, tracking dates & returns', monthScoped: true },

  // Productivity
  { id: 'prod_daily_plan', category: 'productivity', title: 'Daily plan', paperStyle: 'schedule', hint: 'Opens your live Daily Planner view', monthScoped: false, actionRoute: 'daily' },
  { id: 'prod_reviews', category: 'productivity', title: 'Weekly and monthly review', paperStyle: 'reflection', hint: 'What worked, what drained, what is next', monthScoped: true },
  { id: 'prod_projects', category: 'productivity', title: 'Project tracker', paperStyle: 'checklist', hint: 'Active projects, next steps & deadlines', monthScoped: false },
  { id: 'prod_brain_dump', category: 'productivity', title: 'Brain dump', paperStyle: 'dot', hint: 'Open canvas for loose thoughts & ideas', monthScoped: true },
];

export function buildPageStorageKey(templateId, year, monthIndex = null) {
  if (monthIndex !== null && monthIndex !== undefined && monthIndex >= 0 && monthIndex <= 11) {
    return `${templateId}__${year}__m${monthIndex}`;
  }
  return `${templateId}__${year}`;
}

export function getLinkedPagesCount(customPages = []) {
  // 21 built-in templates + 12 real monthly overview anchors + any custom user pages
  return BUILT_IN_PAGES.length + 12 + customPages.length;
}
