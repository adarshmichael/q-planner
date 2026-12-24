// Q Planner — Local-timezone-safe date utilities (never shifts around midnight via UTC)

const DAYS_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const DAYS_LONG = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTHS_LONG = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

export function pad2(n) {
  return String(n).padStart(2, '0');
}

export function toDateKey(input = new Date()) {
  if (typeof input === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(input)) return input;
  const d = input instanceof Date ? input : new Date(input);
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

export function fromDateKey(key) {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d, 0, 0, 0, 0);
}

export function getTodayKey() {
  return toDateKey(new Date());
}

export function addDays(keyOrDate, amount) {
  const d = typeof keyOrDate === 'string' ? fromDateKey(keyOrDate) : new Date(keyOrDate);
  d.setDate(d.getDate() + amount);
  return toDateKey(d);
}

export function diffDays(aKey, bKey) {
  const a = fromDateKey(aKey);
  const b = fromDateKey(bKey);
  return Math.round((a - b) / (1000 * 60 * 60 * 24));
}

export function getWeekDays(anchorKey, weekStartsOn = 1) {
  const anchor = fromDateKey(anchorKey);
  const dow = anchor.getDay();
  const offset = (dow - weekStartsOn + 7) % 7;
  const start = new Date(anchor);
  start.setDate(anchor.getDate() - offset);
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    return toDateKey(d);
  });
}

export function getMonthGrid(year, month, weekStartsOn = 1) {
  const firstOfMonth = new Date(year, month, 1);
  const dow = firstOfMonth.getDay();
  const offset = (dow - weekStartsOn + 7) % 7;
  const start = new Date(year, month, 1 - offset);
  return Array.from({ length: 42 }, (_, i) => {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    return {
      key: toDateKey(d),
      dayNum: d.getDate(),
      inMonth: d.getMonth() === month,
    };
  });
}

export function getGreeting(now = new Date()) {
  const h = now.getHours();
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
}

export function formatEyebrowDate(key) {
  const d = fromDateKey(key);
  return `${DAYS_LONG[d.getDay()]} ${d.getDate()} ${MONTHS_LONG[d.getMonth()]}`.toUpperCase();
}

export function formatDayHeading(key) {
  const d = fromDateKey(key);
  return `${DAYS_LONG[d.getDay()]} ${d.getDate()} ${MONTHS_SHORT[d.getMonth()]}`;
}

export function formatLongDayTitle(key) {
  const d = fromDateKey(key);
  return `${DAYS_LONG[d.getDay()]} ${d.getDate()} ${MONTHS_LONG[d.getMonth()]}`;
}

export function formatShortDate(key) {
  const d = fromDateKey(key);
  return `${d.getDate()} ${MONTHS_SHORT[d.getMonth()]}`;
}

export function formatDayShortName(key) {
  return DAYS_SHORT[fromDateKey(key).getDay()];
}

export function formatDayNumber(key) {
  return fromDateKey(key).getDate();
}

export function formatWeekRange(weekDays, includeYear = false) {
  if (!weekDays || weekDays.length === 0) return '';
  const start = fromDateKey(weekDays[0]);
  const end = fromDateKey(weekDays[weekDays.length - 1]);
  const s = `${start.getDate()} ${MONTHS_SHORT[start.getMonth()]}`;
  const e = `${end.getDate()} ${MONTHS_SHORT[end.getMonth()]}`;
  if (includeYear) {
    return `${s} to ${e} ${end.getFullYear()}`;
  }
  return `${s} – ${e}`;
}

export function formatMonthTitle(year, month) {
  return `${MONTHS_LONG[month]} ${year}`;
}

export function formatMonthShort(key) {
  return MONTHS_SHORT[fromDateKey(key).getMonth()];
}

export function timeToMinutes(hhmm) {
  if (!hhmm || !/^\d{1,2}:\d{2}$/.test(hhmm)) return 0;
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

export function minutesToTime(totalMinutes) {
  const clamped = Math.max(0, Math.min(23 * 60 + 59, Math.round(totalMinutes)));
  return `${pad2(Math.floor(clamped / 60))}:${pad2(clamped % 60)}`;
}

export function formatTimeDisplay(hhmm, timeFormat = '24h') {
  if (!hhmm || !/^\d{1,2}:\d{2}$/.test(hhmm)) return '';
  const [h, m] = hhmm.split(':').map(Number);
  if (timeFormat === '12h') {
    const suffix = h >= 12 ? 'PM' : 'AM';
    const hour12 = h % 12 === 0 ? 12 : h % 12;
    return `${hour12}:${pad2(m)} ${suffix}`;
  }
  return `${pad2(h)}:${pad2(m)}`;
}

export function getMinutesUntil(dateKey, hhmm, now = new Date()) {
  const d = fromDateKey(dateKey);
  const [h, m] = (hhmm || '09:00').split(':').map(Number);
  d.setHours(h, m, 0, 0);
  return Math.round((d - now) / (1000 * 60));
}

export function formatRelativeMinutes(mins) {
  if (mins < -60) return 'Earlier today';
  if (mins <= 0 && mins >= -60) return 'In progress';
  if (mins < 60) return `In ${mins} min`;
  const h = Math.floor(mins / 60);
  const rem = mins % 60;
  return rem > 0 ? `In ${h}h ${rem}m` : `In ${h}h`;
}

export function getCurrentTimeHHMM(now = new Date()) {
  return `${pad2(now.getHours())}:${pad2(now.getMinutes())}`;
}
