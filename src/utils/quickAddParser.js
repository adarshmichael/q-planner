// Lightweight natural quick-add parser (inspired by reference video: "Dentist Fri 15:00")
import { addDays, fromDateKey, getTodayKey, pad2, toDateKey } from './dateUtils.js';

const WEEKDAY_MAP = {
  sun: 0, sunday: 0,
  mon: 1, monday: 1,
  tue: 2, tues: 2, tuesday: 2,
  wed: 3, wednesday: 3,
  thu: 4, thur: 4, thurs: 4, thursday: 4,
  fri: 5, friday: 5,
  sat: 6, saturday: 6,
};

function nextWeekdayKey(targetDow, baseKey) {
  const base = fromDateKey(baseKey);
  const diff = (targetDow - base.getDay() + 7) % 7;
  return addDays(baseKey, diff === 0 ? 7 : diff);
}

/**
 * Parses short inputs like:
 *  - "Dentist Fri 15:00" -> { kind: 'event', title: 'Dentist', date: ..., startTime: '15:00' }
 *  - "Lunch tomorrow 1:30pm" -> { kind: 'event', title: 'Lunch', date: ..., startTime: '13:30' }
 *  - "Renew passport today" -> { kind: 'task', title: 'Renew passport', date: todayKey }
 */
export function parseQuickAdd(rawInput, fallbackDate = getTodayKey()) {
  let text = (rawInput || '').trim();
  if (!text) return null;

  let date = fallbackDate;
  let startTime = null;
  let explicitDate = false;

  // Extract time: 15:00, 9:30, 3pm, 1:30 pm
  const time24Match = text.match(/\b(?:at\s+)?([01]?\d|2[0-3]):([0-5]\d)(?:\s*(am|pm))?\b/i);
  const time12Match = !time24Match ? text.match(/\b(?:at\s+)?(1[0-2]|[1-9])\s*(am|pm)\b/i) : null;

  if (time24Match) {
    let h = Number(time24Match[1]);
    const m = Number(time24Match[2]);
    const mer = time24Match[3]?.toLowerCase();
    if (mer === 'pm' && h < 12) h += 12;
    if (mer === 'am' && h === 12) h = 0;
    startTime = `${pad2(h)}:${pad2(m)}`;
    text = text.replace(time24Match[0], ' ');
  } else if (time12Match) {
    let h = Number(time12Match[1]);
    const mer = time12Match[2].toLowerCase();
    if (mer === 'pm' && h < 12) h += 12;
    if (mer === 'am' && h === 12) h = 0;
    startTime = `${pad2(h)}:00`;
    text = text.replace(time12Match[0], ' ');
  }

  // Extract relative date words
  if (/\btomorrow\b/i.test(text)) {
    date = addDays(getTodayKey(), 1);
    explicitDate = true;
    text = text.replace(/\b(?:on\s+)?tomorrow\b/i, ' ');
  } else if (/\btoday\b/i.test(text)) {
    date = getTodayKey();
    explicitDate = true;
    text = text.replace(/\b(?:on\s+)?today\b/i, ' ');
  } else {
    const wdRegex = /\b(?:on\s+)?(sun(?:day)?|mon(?:day)?|tue(?:s|sday)?|wed(?:nesday)?|thu(?:r|rs|rsday)?|fri(?:day)?|sat(?:urday)?)\b/i;
    const wdMatch = text.match(wdRegex);
    if (wdMatch) {
      const dow = WEEKDAY_MAP[wdMatch[1].toLowerCase()];
      date = nextWeekdayKey(dow, getTodayKey());
      explicitDate = true;
      text = text.replace(wdMatch[0], ' ');
    }
  }

  const cleanedTitle = text.replace(/\s+(?:on|at)\s*$/i, '').replace(/\s{2,}/g, ' ').trim();
  const title = cleanedTitle || rawInput.trim();

  return {
    kind: startTime ? 'event' : 'task',
    title,
    date: toDateKey(date),
    startTime,
    explicitDate,
  };
}
