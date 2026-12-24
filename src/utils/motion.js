// Shared calm editorial motion curves & reusable variants (RULES.md)
// No bouncing or heavy particle bursts; GPU-composited transform/opacity only.

export const EASE_EDITORIAL = [0.22, 1, 0.36, 1];

export const pageVariants = {
  initial: { opacity: 0, y: 8 },
  animate: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.28, ease: EASE_EDITORIAL },
  },
  exit: {
    opacity: 0,
    y: -6,
    transition: { duration: 0.16, ease: EASE_EDITORIAL },
  },
};

export const staggerContainer = {
  hidden: { opacity: 1 },
  show: {
    opacity: 1,
    transition: { staggerChildren: 0.055, delayChildren: 0.02 },
  },
};

export const staggerItem = {
  hidden: { opacity: 0, y: 10 },
  show: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.32, ease: EASE_EDITORIAL },
  },
};
