import React from 'react';

/**
 * Minimalist botanical sprout/flower SVG matching v1.mp4 habit cards.
 * Visually grows from seed/sprout (0%) -> leafy stem (50%) -> blooming flower (100%).
 */
export function HabitPlantArt({ progress = 0, color = 'blush', size = 44 }) {
  const pct = Math.max(0, Math.min(1, progress));
  const petalMap = {
    sky: '#7AAECF',
    peach: '#D9855F',
    lavender: '#9B7FC0',
    blush: '#C95B87',
    green: '#6A9D60',
  };
  const centerMap = {
    sky: '#F5DF9F',
    peach: '#FBE8C2',
    lavender: '#F6E6A8',
    blush: '#F4CE7C',
    green: '#F5E3A3',
  };
  const petal = petalMap[color] || '#C95B87';
  const center = centerMap[color] || '#F4CE7C';
  const stemHeight = 14 + pct * 18;
  const topY = 50 - stemHeight;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 56 56"
      aria-hidden="true"
      style={{ flexShrink: 0, overflow: 'visible' }}
    >
      {/* Subtle soil mound */}
      <ellipse cx="28" cy="51" rx="14" ry="3.5" fill="rgba(125, 88, 92, 0.14)" />
      {/* Stem */}
      <path
        d={`M28 50 Q${pct > 0.5 ? 25 : 28} ${50 - stemHeight * 0.5} 28 ${topY}`}
        stroke="#6B9462"
        strokeWidth="2.4"
        strokeLinecap="round"
        fill="none"
        style={{ transition: 'd 320ms ease' }}
      />
      {/* Left leaf */}
      <path
        d={`M28 ${50 - stemHeight * 0.42} Q18 ${50 - stemHeight * 0.52} 17 ${50 - stemHeight * 0.66} Q24 ${50 - stemHeight * 0.6} 28 ${50 - stemHeight * 0.42} Z`}
        fill="#88B17D"
        opacity={pct > 0.1 ? 1 : 0.72}
      />
      {/* Right leaf */}
      <path
        d={`M28 ${50 - stemHeight * 0.56} Q38 ${50 - stemHeight * 0.64} 40 ${50 - stemHeight * 0.78} Q33 ${50 - stemHeight * 0.74} 28 ${50 - stemHeight * 0.56} Z`}
        fill="#759F6A"
        opacity={pct >= 0.35 ? 1 : 0.65}
      />
      {/* Bud / blooming flower */}
      {pct >= 0.99 ? (
        <g transform={`translate(28, ${topY})`}>
          <circle cx="0" cy="-7" r="5.2" fill={petal} />
          <circle cx="6.5" cy="-2" r="5.2" fill={petal} opacity="0.92" />
          <circle cx="4" cy="5.5" r="5.2" fill={petal} opacity="0.88" />
          <circle cx="-4" cy="5.5" r="5.2" fill={petal} opacity="0.88" />
          <circle cx="-6.5" cy="-2" r="5.2" fill={petal} opacity="0.92" />
          <circle cx="0" cy="0" r="4" fill={center} />
        </g>
      ) : pct > 0 ? (
        <g transform={`translate(28, ${topY})`}>
          <ellipse cx="0" cy="-2" rx={3 + pct * 2.5} ry={4 + pct * 2.5} fill={petal} opacity={0.55 + pct * 0.4} />
        </g>
      ) : (
        <circle cx="28" cy={topY} r="2.6" fill="#9CB891" />
      )}
    </svg>
  );
}
