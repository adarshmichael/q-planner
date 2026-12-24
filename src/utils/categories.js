// Pastel category accents, habit presets, icons, and mood options (RULES.md)

export const CATEGORIES = [
  { id: 'blush', label: 'Personal', bg: '#FADCE5', ink: '#7D204B', border: '#F2CAD7', dot: '#B52C69' },
  { id: 'lavender', label: 'Focus', bg: '#E8DFF1', ink: '#523970', border: '#DAD0E6', dot: '#7B5EA7' },
  { id: 'sky', label: 'Health', bg: '#DCECF5', ink: '#275672', border: '#C7DFEE', dot: '#4A89AD' },
  { id: 'green', label: 'Growth', bg: '#DCE9D2', ink: '#35572C', border: '#C9DCBC', dot: '#5B8A4E' },
  { id: 'peach', label: 'Life', bg: '#FBE4D8', ink: '#7A3D22', border: '#F0D2C2', dot: '#C46D45' },
];

export function getCategory(id) {
  return CATEGORIES.find((c) => c.id === id) || CATEGORIES[0];
}

export const HABIT_ICON_KEYS = [
  { id: 'droplet', label: 'Water' },
  { id: 'footprints', label: 'Exercise' },
  { id: 'moon', label: 'Sleep' },
  { id: 'sparkles', label: 'Meditation' },
  { id: 'book', label: 'Reading' },
  { id: 'heart', label: 'Stretching' },
  { id: 'sun', label: 'Morning' },
  { id: 'leaf', label: 'Nature' },
];

// One-tap presets matching Phase 3 Habits spec (water, exercise, sleep, stretching, meditation, reading, custom)
export const HABIT_PRESETS = [
  { id: 'water', label: 'Water', title: 'Drink water', color: 'sky', icon: 'droplet', targetCount: 8, unit: 'glasses', targetLabel: '8 glasses', frequency: 'daily' },
  { id: 'exercise', label: 'Exercise', title: 'Move 30 minutes', color: 'peach', icon: 'footprints', targetCount: 30, unit: 'min', targetLabel: '30 min', frequency: 'daily' },
  { id: 'sleep', label: 'Sleep', title: 'Sleep 7 hours', color: 'lavender', icon: 'moon', targetCount: 7, unit: 'h', targetLabel: '7 h', frequency: 'daily' },
  { id: 'stretch', label: 'Stretching', title: 'Stretch', color: 'blush', icon: 'heart', targetCount: 10, unit: 'min', targetLabel: '10 min', frequency: 'daily' },
  { id: 'meditation', label: 'Meditation', title: 'Meditate', color: 'green', icon: 'sparkles', targetCount: 10, unit: 'min', targetLabel: '10 min', frequency: 'daily' },
  { id: 'reading', label: 'Reading', title: 'Read 20 pages', color: 'peach', icon: 'book', targetCount: 20, unit: 'pages', targetLabel: '20 pages', frequency: 'daily' },
];

export const MOOD_OPTIONS = [
  { value: 1, label: 'Low', color: '#E8DFF1' },
  { value: 2, label: 'Tired', color: '#DCECF5' },
  { value: 3, label: 'Steady', color: '#FBE4D8' },
  { value: 4, label: 'Good', color: '#DCE9D2' },
  { value: 5, label: 'Bright', color: '#FADCE5' },
];
