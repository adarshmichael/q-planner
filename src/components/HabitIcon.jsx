import React from 'react';
import {
  BookOpen,
  Droplets,
  Footprints,
  Heart,
  Leaf,
  Moon,
  Sparkles,
  Sun,
} from 'lucide-react';

const ICON_MAP = {
  droplet: Droplets,
  footprints: Footprints,
  moon: Moon,
  sparkles: Sparkles,
  book: BookOpen,
  heart: Heart,
  sun: Sun,
  leaf: Leaf,
};

export function HabitIcon({ name = 'sparkles', size = 18, strokeWidth = 1.75, className = '' }) {
  const Icon = ICON_MAP[name] || Sparkles;
  return <Icon size={size} strokeWidth={strokeWidth} className={className} />;
}
