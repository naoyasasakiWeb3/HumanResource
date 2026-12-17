export interface Series {
  label: string;
  color: string;
  values: number[];
  dashed?: boolean;
}

interface LineChartProps {
  series: Series[];
  yMax?: number;
  height?: number;
  threshold?: { y: number; label: string };
  markers?: number[];
  cursor?: number;
}

const W = 640;
const PAD = { l: 34, r: 10, t: 10, b: 22 };

export function LineChart({ series, yMax = 1, height = 180, threshold, markers = [], cursor }: LineChartProps) {
  const n = Math.max(...series.map((s) => s.values.length), 2);
  const iw = W - PAD.l - PAD.r;
  const ih = height - PAD.t - PAD.b;
  const sx = (i: number) => PAD.l + (i / (n - 1)) * iw;
  const sy = (v: number) => PAD.t + ih - (Math.min(v, yMax) / yMax) * ih;
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => f * yMax);

  return (
    <div className="chart">
      <svg viewBox={`0 0 ${W} ${height}`} width="100%">
        {ticks.map((t) => (
          <g key={t}>
            <line x1={PAD.l} x2={W - PAD.r} y1={sy(t)} y2={sy(t)} className="grid" />
            <text x={PAD.l - 6} y={sy(t) + 4} className="axis" textAnchor="end">
              {t.toFixed(yMax < 1 ? 2 : 1)}
            </text>
          </g>
        ))}
        {[0, 13, 26, 39, n - 1].map((w) => (
          <text key={w} x={sx(w)} y={height - 6} className="axis" textAnchor="middle">
            {w + 1}週
          </text>
        ))}
        {markers.map((m) => (
          <line key={`m${m}`} x1={sx(m)} x2={sx(m)} y1={PAD.t} y2={PAD.t + ih} className="marker" />
        ))}
        {threshold && (
          <g>
            <line x1={PAD.l} x2={W - PAD.r} y1={sy(threshold.y)} y2={sy(threshold.y)} className="threshold" />
            <text x={W - PAD.r - 4} y={sy(threshold.y) - 4} className="axis threshold-label" textAnchor="end">
              {threshold.label}
            </text>
          </g>
        )}
        {series.map((s) => (
          <polyline
            key={s.label}
            fill="none"
            stroke={s.color}
            strokeWidth={s.dashed ? 1.5 : 2.2}
            strokeDasharray={s.dashed ? '5 4' : undefined}
            points={s.values.map((v, i) => `${sx(i)},${sy(v)}`).join(' ')}
          />
        ))}
        {cursor !== undefined && <line x1={sx(cursor)} x2={sx(cursor)} y1={PAD.t} y2={PAD.t + ih} className="cursor" />}
      </svg>
      <div className="legend">
        {series.map((s) => (
          <span key={s.label}>
            <i style={{ background: s.color, opacity: s.dashed ? 0.5 : 1 }} />
            {s.label}
          </span>
        ))}
      </div>
    </div>
  );
}

export function heatColor(v: number, hue = 212): string {
  const c = Math.min(1, Math.max(0, v));
  return `hsl(${hue} ${30 + 55 * c}% ${96 - 52 * c}%)`;
}

interface HeatmapProps {
  rows: { label: string; values: number[]; tag?: string }[];
  cursor?: number;
}

export function Heatmap({ rows, cursor }: HeatmapProps) {
  const n = rows[0]?.values.length ?? 0;
  const labelW = 185;
  const cw = (W - labelW - 8) / Math.max(1, n);
  const ch = 16;
  return (
    <svg viewBox={`0 0 ${W} ${rows.length * ch + 18}`} width="100%" className="chart">
      {rows.map((r, ri) => (
        <g key={r.label}>
          <text x={labelW - 6} y={ri * ch + 12} className="axis" textAnchor="end">
            {r.label}
          </text>
          {r.values.map((v, i) => (
            <rect key={i} x={labelW + i * cw} y={ri * ch} width={cw + 0.4} height={ch - 2} fill={heatColor(v)} />
          ))}
          {r.tag && (
            <text x={4} y={ri * ch + 12} className={`axis tag-${r.tag}`}>
              {r.tag === 'ignition' ? '点火' : r.tag === 'dual' ? '両用' : '持続'}
            </text>
          )}
        </g>
      ))}
      {[0, 13, 26, 39, n - 1].map((w) => (
        <text key={w} x={labelW + w * cw + cw / 2} y={rows.length * ch + 13} className="axis" textAnchor="middle">
          {w + 1}
        </text>
      ))}
      {cursor !== undefined && (
        <rect x={labelW + cursor * cw} y={0} width={cw} height={rows.length * ch} fill="none" stroke="#111" strokeWidth={1.2} />
      )}
    </svg>
  );
}

export function Bar({ value, max = 1, color = '#2f6fdb', negative = false }: { value: number; max?: number; color?: string; negative?: boolean }) {
  const pct = Math.min(100, (Math.abs(value) / max) * 100);
  return (
    <div className="bar">
      <div style={{ width: `${pct}%`, background: negative ? '#d64545' : color }} />
    </div>
  );
}
