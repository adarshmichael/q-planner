import React, { useId } from 'react';
import { motion } from 'framer-motion';
import { Minus, Plus } from 'lucide-react';

/**
 * Animated tapered water tumbler inspired directly by v1.mp4 (00:18).
 * Works standalone on Home & Habits, synced bidirectionally with dailyNotes.water and water habit.
 */
export function WaterGlassTracker({
  current = 0,
  goal = 8,
  onAdd,
  onUndo,
  onGoalChange,
  compact = false,
}) {
  const safeGoal = Math.max(1, Math.min(20, Number(goal) || 8));
  const safeCurrent = Math.max(0, Number(current) || 0);
  const ratio = Math.max(0, Math.min(1, safeCurrent / safeGoal));
  const done = safeCurrent >= safeGoal;

  const uid = useId().replace(/:/g, '');
  const clipId = `qTumbler_${uid}`;
  const waterGradId = `qWater_${uid}`;
  const glassGradId = `qGlass_${uid}`;

  // Tumbler polygon interior coordinates inside viewBox 0 0 180 210
  const glassTopY = 34;
  const glassBottomY = 186;
  const liquidHeight = ratio * (glassBottomY - glassTopY - 8);
  const liquidY = glassBottomY - liquidHeight;

  return (
    <div className={`card water-card ${compact ? 'compact' : ''}`}>
      <div className="water-card-head">
        <div>
          <h2 style={{ fontSize: compact ? 24 : 28 }}>Drink water</h2>
          <p className="tabular" style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 2 }}>
            {safeCurrent} of {safeGoal} glasses{done ? ' · Goal kept' : ''}
          </p>
        </div>

        {onGoalChange && (
          <select
            aria-label="Daily water goal"
            className="select"
            style={{ width: 92, padding: '5px 10px', fontSize: 12.5, borderRadius: 999 }}
            value={safeGoal}
            onChange={(e) => onGoalChange(Number(e.target.value))}
          >
            {[4, 6, 8, 10, 12].map((g) => (
              <option key={g} value={g}>{g} goal</option>
            ))}
          </select>
        )}
      </div>

      {/* Animated clear glass tumbler */}
      <div className="water-glass-stage">
        <svg
          viewBox="0 0 180 206"
          className="water-tumbler-svg"
          role="img"
          aria-label={`Water glass filled ${Math.round(ratio * 100)} percent (${safeCurrent} of ${safeGoal} glasses)`}
        >
          <defs>
            <clipPath id={clipId}>
              <path d="M36 32 L144 32 L130 184 Q129 191 121 191 L59 191 Q51 191 50 184 Z" />
            </clipPath>
            <linearGradient id={waterGradId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#B8DDF3" />
              <stop offset="100%" stopColor="#7DB6DC" />
            </linearGradient>
            <linearGradient id={glassGradId} x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="rgba(255,255,255,0.68)" />
              <stop offset="18%" stopColor="rgba(220,236,245,0.22)" />
              <stop offset="82%" stopColor="rgba(220,236,245,0.16)" />
              <stop offset="100%" stopColor="rgba(255,255,255,0.58)" />
            </linearGradient>
          </defs>

          {/* Soft ground shadow */}
          <ellipse cx="90" cy="196" rx="46" ry="6.5" fill="rgba(74, 137, 173, 0.16)" />

          {/* Glass interior background */}
          <path
            d="M36 32 L144 32 L130 184 Q129 191 121 191 L59 191 Q51 191 50 184 Z"
            fill="#F4F9FC"
          />

          {/* Rising water fill clipped inside glass */}
          <g clipPath={`url(#${clipId})`}>
            <motion.rect
              x="24"
              width="132"
              height="200"
              fill={`url(#${waterGradId})`}
              initial={false}
              animate={{ y: liquidY }}
              transition={{ type: 'spring', stiffness: 110, damping: 18 }}
            />
            {/* Gentle meniscus highlight wave */}
            {ratio > 0.01 && (
              <motion.ellipse
                cx="90"
                rx="58"
                ry="5"
                fill="rgba(255, 255, 255, 0.55)"
                initial={false}
                animate={{ cy: liquidY }}
                transition={{ type: 'spring', stiffness: 110, damping: 18 }}
              />
            )}
            {/* Subtle volume tick marks */}
            {[0.25, 0.5, 0.75].map((tick) => {
              const ty = glassBottomY - tick * (glassBottomY - glassTopY - 8);
              return (
                <line
                  key={tick}
                  x1="60"
                  y1={ty}
                  x2="72"
                  y2={ty}
                  stroke="rgba(39, 86, 114, 0.25)"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                />
              );
            })}
          </g>

          {/* Subtle glass shine & outline */}
          <path
            d="M36 32 L144 32 L130 184 Q129 191 121 191 L59 191 Q51 191 50 184 Z"
            fill={`url(#${glassGradId})`}
            stroke="#ADC9DA"
            strokeWidth="2.2"
          />
          <ellipse cx="90" cy="32" rx="54" ry="8" fill="rgba(255,255,255,0.65)" stroke="#ADC9DA" strokeWidth="2" />
          <path
            d="M49 46 L59 176"
            stroke="rgba(255,255,255,0.72)"
            strokeWidth="4"
            strokeLinecap="round"
          />
        </svg>
      </div>

      {/* Controls: undo (-) and Pour a glass */}
      <div className="water-card-controls">
        <button
          type="button"
          className="water-undo-btn"
          onClick={onUndo}
          disabled={safeCurrent <= 0}
          aria-label="Undo last glass"
          title="Remove 1 glass"
        >
          <Minus size={16} />
        </button>

        <button
          type="button"
          className={`water-pour-btn ${done ? 'done' : ''}`}
          onClick={onAdd}
        >
          <Plus size={16} strokeWidth={2.2} />
          <span>{done ? 'Pour another' : 'Pour a glass'}</span>
        </button>
      </div>
    </div>
  );
}
