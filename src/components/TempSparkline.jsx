export default function TempSparkline({ hours }) {
  if (!hours || hours.length < 2) return null;

  const temps = hours.map((h) => h.temp);
  const min = Math.min(...temps);
  const max = Math.max(...temps);
  const range = Math.max(max - min, 1);

  const width = 800;
  const height = 64;
  const padX = 10;
  const padY = 10;

  const points = hours.map((h, i) => {
    const x = padX + (i / (hours.length - 1)) * (width - padX * 2);
    const y = padY + (1 - (h.temp - min) / range) * (height - padY * 2);
    return { x, y };
  });

  const linePath = points
    .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(' ');

  const areaPath = `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${height} L ${points[0].x.toFixed(1)} ${height} Z`;

  return (
    <div className="sparkline-wrap" aria-label="24-hour temperature trend">
      <div className="sparkline-scale">
        <span>24h Low {Math.round(min)}°C</span>
        <span>24h High {Math.round(max)}°C</span>
      </div>
      <svg viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" className="sparkline-svg">
        <defs>
          <linearGradient id="tempGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.32" />
            <stop offset="100%" stopColor="#38bdf8" stopOpacity="0.02" />
          </linearGradient>
        </defs>
        <path d={areaPath} fill="url(#tempGrad)" className="sparkline-area" />
        <path
          d={linePath}
          fill="none"
          stroke="#38bdf8"
          strokeWidth="2.5"
          strokeLinecap="round"
          className="sparkline-line"
        />
      </svg>
    </div>
  );
}
