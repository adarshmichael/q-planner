import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { EASE_EDITORIAL } from '../utils/motion';

/**
 * Branded editorial loading screen with Q Planner wordmark, cherry blossom emblem, and calm drifting petals.
 */
export function SplashScreen({ visible, reducedMotion = false }) {
  const petals = [
    { x: -78, y: -38, rot: -20, delay: 0.0, size: 11 },
    { x: 84, y: -44, rot: 35, delay: 0.25, size: 9 },
    { x: -96, y: 34, rot: 55, delay: 0.4, size: 8 },
    { x: 96, y: 26, rot: -45, delay: 0.15, size: 10 },
    { x: 24, y: -62, rot: 12, delay: 0.35, size: 7 },
  ];

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          className="splash-screen"
          role="status"
          aria-live="polite"
          aria-label="Loading Q Planner"
          initial={{ opacity: 1 }}
          exit={{ opacity: 0, transition: { duration: 0.35, ease: EASE_EDITORIAL } }}
        >
          <div className="splash-inner">
            {/* Subtle drifting blossom petals */}
            {!reducedMotion &&
              petals.map((p, idx) => (
                <motion.span
                  key={idx}
                  aria-hidden="true"
                  className="splash-petal"
                  style={{
                    width: p.size,
                    height: p.size * 0.65,
                    background: idx % 2 === 0 ? '#F6B7C9' : '#FADCE5',
                  }}
                  initial={{ x: p.x, y: p.y - 14, rotate: p.rot, opacity: 0 }}
                  animate={{ x: p.x - 10, y: p.y + 18, rotate: p.rot + 28, opacity: [0, 0.85, 0.2] }}
                  transition={{
                    duration: 1.6,
                    delay: p.delay,
                    repeat: Infinity,
                    ease: 'easeInOut',
                  }}
                />
              ))}

            {/* Sakura 5-petal blossom emblem */}
            <motion.svg
              width="58"
              height="58"
              viewBox="0 0 64 64"
              aria-hidden="true"
              initial={reducedMotion ? false : { scale: 0.86, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ duration: 0.45, ease: EASE_EDITORIAL }}
            >
              <g transform="translate(32 32)">
                {[0, 72, 144, 216, 288].map((deg) => (
                  <g key={deg} transform={`rotate(${deg})`}>
                    <path
                      d="M0 -4 C-8 -11 -11 -22 -3 -26 C-1 -23 0 -20 0 -20 C0 -20 1 -23 3 -26 C11 -22 8 -11 0 -4 Z"
                      fill="#F6B7C9"
                      stroke="#7D204B"
                      strokeWidth="1.2"
                      strokeLinejoin="round"
                    />
                  </g>
                ))}
                <circle r="5" fill="#7D204B" />
                <circle r="2" fill="#C99B43" />
              </g>
            </motion.svg>

            <motion.div
              className="splash-wordmark"
              initial={reducedMotion ? false : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.42, delay: 0.08, ease: EASE_EDITORIAL }}
            >
              Q Planner
            </motion.div>

            <motion.div
              className="splash-bar-track"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.15 }}
            >
              <motion.div
                className="splash-bar-fill"
                initial={{ x: '-100%' }}
                animate={{ x: '100%' }}
                transition={
                  reducedMotion
                    ? { duration: 0 }
                    : { duration: 1.15, repeat: Infinity, ease: 'easeInOut' }
                }
              />
            </motion.div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
