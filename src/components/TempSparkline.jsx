function formatShortHour(iso) {
  return new Date(iso)
    .toLocaleTimeString([], { hour: 'numeric', hour12: true })
    .toLowerCase();
}

function toFahrenheit(celsius) {
  return Math.round((celsius * 9) / 5 + 32);
}

export default function TempSparkline({ hours }) {
  if (!hours || hours.length < 2) return null;

  const temps = hours.map((h) => h.temp);
  const min = Math.min(...temps);
  const max = Math.max(...temps);
  const range = Math.max(max - min, 1);

  const width = 600;
  const height = 96;
  const padX = 28;
  const padTop = 28;
  const padBottom = 20;
  const plotHeight = height - padTop - padBottom;

  const points = hours.map((h, i) => {
    const x = padX + (i / (hours.length - 1)) * (width - padX * 2);
    const y = padTop + (1 - (h.temp - min) / range) * plotHeight;
    return { x, y, temp: h.temp, hour: h, index: i };
  });

  const linePath = points
    .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(' ');

  const areaBottom = height - padBottom;
  const areaPath = `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${areaBottom} L ${points[0].x.toFixed(1)} ${areaBottom} Z`;

  // Pick evenly spaced hourly markers (every 3 hours) so labels stay crisp and never overlap
  const step = Math.max(1, Math.floor(hours.length / 8));
  const markerPoints = points.filter((_, idx) => idx % step === 0);

  return (
    <div className="sparkline-wrap" aria-label="24-hour temperature trend">
      <div className="sparkline-scale">
        <span>24h Low {Math.round(min)}°C / {toFahrenheit(min)}°F</span>
        <span>Hourly Trend</span>
        <span>24h High {Math.round(max)}°C / {toFahrenheit(max)}°F</span>
      </div>

      <svg viewBox={`0 0 ${width} ${height}`} className="sparkline-svg">
        <defs>
          <linearGradient id="tempGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.32" />
            <stop offset="100%" stopColor="#38bdf8" stopOpacity="0.02" />
          </linearGradient>
        </defs>

        {/* Subtle baseline */}
        <line
          x1={padX}
          y1={areaBottom}
          x2={width - padX}
          y2={areaBottom}
          stroke="rgba(255, 255, 255, 0.08)"
          strokeWidth="1"
        />

        <path d={areaPath} fill="url(#tempGrad)" className="sparkline-area" />
        <path
          d={linePath}
          fill="none"
          stroke="#38bdf8"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="sparkline-line"
        />

        {/* Hourly degree & time markers */}
        {markerPoints.map((p) => (
          <g key={p.hour.time}>
            <line
              x1={p.x}
              y1={p.y + 4}
              x2={p.x}
              y2={areaBottom}
              stroke="rgba(255, 255, 255, 0.08)"
              strokeWidth="1"
              strokeDasharray="2 3"
            />
            <circle
              cx={p.x}
              cy={p.y}
              r={3}
              fill="#38bdf8"
              stroke="#0f172a"
              strokeWidth="1.5"
            />
            <text
              x={p.x}
              y={p.y - 8}
              textAnchor="middle"
              fill="#f8fafc"
              fontSize="10.5"
              fontWeight="600"
            >
              {Math.round(p.temp)}°/{toFahrenheit(p.temp)}°
            </text>
            <text
              x={p.x}
              y={height - 5}
              textAnchor="middle"
              fill="rgba(226, 232, 240, 0.72)"
              fontSize="11"
            >
              {formatShortHour(p.hour.time)}
            </text>
          </g>
        ))}
      </svg>
    </div>
  );
}
