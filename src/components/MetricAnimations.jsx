import { motion } from 'motion/react';

/**
 * Staggered animated wrapper for each metric card.
 */
export function MetricCard({ index = 0, className = '', children }) {
  return (
    <motion.div
      className={`metric-box ${className}`}
      initial={{ opacity: 0, y: 8, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{
        duration: 0.36,
        delay: index * 0.04,
        ease: [0.22, 1, 0.36, 1],
      }}
      whileHover={{
        y: -2,
        transition: { duration: 0.18, ease: 'easeOut' },
      }}
    >
      {children}
    </motion.div>
  );
}

/**
 * Compact animated compass dial for wind direction & speed.
 */
export function WindCompass({ directionDeg = 0, speedKmh = 0 }) {
  const deg = Number.isFinite(directionDeg) ? directionDeg : 0;
  // Subtle wind-flutter amplitude scaled by wind speed (0.5° to 4°)
  const flutter = speedKmh > 1 ? Math.min(4, Math.max(0.8, speedKmh * 0.12)) : 0;
  const flutterDuration = speedKmh > 1 ? Math.max(1.2, 3.2 - speedKmh * 0.05) : 3;

  return (
    <div className="wind-compass" title={`Wind direction: ${Math.round(deg)}°`}>
      <svg width="40" height="40" viewBox="0 0 40 40" aria-hidden="true">
        {/* Outer dial ring */}
        <circle
          cx="20"
          cy="20"
          r="17"
          fill="rgba(15, 23, 42, 0.45)"
          stroke="rgba(255, 255, 255, 0.16)"
          strokeWidth="1.2"
        />
        {/* Cardinal ticks: N (top), E, S, W */}
        <line x1="20" y1="3.5" x2="20" y2="6.5" stroke="#34d399" strokeWidth="1.8" strokeLinecap="round" />
        <line x1="36.5" y1="20" x2="33.5" y2="20" stroke="rgba(255,255,255,0.35)" strokeWidth="1.2" strokeLinecap="round" />
        <line x1="20" y1="36.5" x2="20" y2="33.5" stroke="rgba(255,255,255,0.35)" strokeWidth="1.2" strokeLinecap="round" />
        <line x1="3.5" y1="20" x2="6.5" y2="20" stroke="rgba(255,255,255,0.35)" strokeWidth="1.2" strokeLinecap="round" />

        {/* Rotating needle */}
        <motion.g
          style={{ transformOrigin: '50% 50%' }}
          initial={{ rotate: deg }}
          animate={{
            rotate: flutter > 0 ? [deg - flutter, deg + flutter, deg - flutter] : deg,
          }}
          transition={
            flutter > 0
              ? {
                  rotate: {
                    repeat: Infinity,
                    duration: flutterDuration,
                    ease: 'easeInOut',
                  },
                }
              : { type: 'spring', stiffness: 90, damping: 14 }
          }
        >
          {/* Invisible 40x40 bounds so 50% 50% is always exact center (20, 20) */}
          <rect x="0" y="0" width="40" height="40" fill="none" />
          {/* Pointer arrow */}
          <polygon points="20,6.5 23.2,20 20,17.8 16.8,20" fill="#38bdf8" />
          {/* Tail */}
          <polygon points="20,33.5 22.2,20 20,21.8 17.8,20" fill="rgba(255, 255, 255, 0.32)" />
        </motion.g>

        {/* Center pivot */}
        <circle cx="20" cy="20" r="2.2" fill="#f8fafc" />
      </svg>
    </div>
  );
}

/**
 * Compact semi-circular gauge for barometric pressure (980–1040 hPa).
 */
export function PressureGauge({ pressure = 1013 }) {
  const minP = 980;
  const maxP = 1040;
  const clamped = Math.max(minP, Math.min(maxP, pressure || 1013));
  const ratio = (clamped - minP) / (maxP - minP);
  // Angle from -180deg (left) to 0deg (right) along top arc
  const angleRad = Math.PI * (1 - ratio);
  const cx = 20;
  const cy = 20;
  const r = 14;
  const dotX = cx + r * Math.cos(angleRad);
  const dotY = cy - r * Math.sin(angleRad);

  return (
    <svg width="40" height="24" viewBox="0 0 40 24" className="pressure-gauge" aria-hidden="true">
      {/* Background arc */}
      <path
        d="M 6 20 A 14 14 0 0 1 34 20"
        fill="none"
        stroke="rgba(255, 255, 255, 0.16)"
        strokeWidth="3"
        strokeLinecap="round"
      />
      {/* Active arc */}
      <motion.path
        d="M 6 20 A 14 14 0 0 1 34 20"
        fill="none"
        stroke="#38bdf8"
        strokeWidth="3"
        strokeLinecap="round"
        initial={{ pathLength: 0 }}
        animate={{ pathLength: Math.max(0.05, ratio) }}
        transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
      />
      {/* Indicator dot */}
      <motion.circle
        r="2.8"
        fill="#f8fafc"
        stroke="#38bdf8"
        strokeWidth="1.2"
        initial={{ cx: 6, cy: 20 }}
        animate={{ cx: dotX, cy: dotY }}
        transition={{ type: 'spring', stiffness: 80, damping: 14 }}
      />
    </svg>
  );
}

/**
 * Sleek animated progress bar for percentage / index metrics.
 */
export function MetricBar({ value = 0, max = 100, color = '#38bdf8' }) {
  const pct = Math.max(0, Math.min(100, (value / max) * 100));
  return (
    <div className="metric-bar-track" aria-hidden="true">
      <motion.div
        className="metric-bar-fill"
        style={{ background: color }}
        initial={{ width: 0 }}
        animate={{ width: `${pct}%` }}
        transition={{ duration: 0.85, ease: [0.22, 1, 0.36, 1] }}
      />
    </div>
  );
}

/**
 * Tiny animated rain droplets when precipitation or high rain chance is present.
 */
export function RainDrops({ active = false }) {
  if (!active) return null;
  return (
    <span className="rain-drops" aria-hidden="true">
      {[0, 1, 2].map((i) => (
        <motion.span
          key={i}
          className="rain-drop-dot"
          animate={{ y: [0, 5, 0], opacity: [0.35, 1, 0.35] }}
          transition={{
            repeat: Infinity,
            duration: 1.1,
            delay: i * 0.25,
            ease: 'easeInOut',
          }}
        />
      ))}
    </span>
  );
}
