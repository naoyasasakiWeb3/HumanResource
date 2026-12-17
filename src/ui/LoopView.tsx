import { useState } from 'react';
import { causalLoops, loopEdges, loopNodes } from '../model/loops';
import type { LoopNode } from '../model/types';
import { loopActivity, nodeValues } from '../sim/loopStrength';
import type { SimResult } from '../sim/types';
import { Bar, heatColor } from './charts';

const W = 1100;
const H = 640;
const nodeW = (n: LoopNode) => Math.max(90, [...n.label].length * 12 + 18);
const NODE_H = 30;

/** 矩形の境界と、中心から外へ向かう線分の交点 */
function clip(n: LoopNode, tx: number, ty: number) {
  const dx = tx - n.x;
  const dy = ty - n.y;
  const hw = nodeW(n) / 2 + 3;
  const hh = NODE_H / 2 + 3;
  const s = Math.min(hw / Math.abs(dx || 1e-9), hh / Math.abs(dy || 1e-9));
  return { x: n.x + dx * s, y: n.y + dy * s };
}

const edgeKey = (a: string, b: string) => `${a}>${b}`;

export function LoopView({ result }: { result: SimResult }) {
  const [week, setWeek] = useState(result.states.length - 1);
  const [focus, setFocus] = useState<string | null>(null);
  const t = Math.min(week, result.states.length - 1);
  const st = result.states[t];
  const values = nodeValues(st, result.config);
  const activity = loopActivity(st, result.config);
  const byId = new Map(loopNodes.map((n) => [n.id, n]));

  const focusEdges = new Set<string>();
  const focusLoop = causalLoops.find((l) => l.id === focus);
  if (focusLoop) for (let i = 0; i < focusLoop.path.length - 1; i++) focusEdges.add(edgeKey(focusLoop.path[i], focusLoop.path[i + 1]));

  return (
    <div className="loops">
      <div className="card">
        <div className="loop-toolbar">
          <label>
            時点：<b>{t + 1} 週目</b>
            <input type="range" min={0} max={result.states.length - 1} value={t} onChange={(e) => setWeek(+e.target.value)} />
          </label>
          <span className="muted small">ノードの濃さ＝その時点の値。ループを選ぶと経路をハイライト。‖ は遅延を伴う因果。</span>
        </div>
        <svg viewBox={`0 0 ${W} ${H}`} width="100%" className="cld">
          <defs>
            {['pos', 'neg', 'hl'].map((k) => (
              <marker key={k} id={`arr-${k}`} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto">
                <path d="M0,0 L10,5 L0,10 z" className={`arr-${k}`} />
              </marker>
            ))}
          </defs>
          {loopEdges.map((e) => {
            const a = byId.get(e.from)!;
            const b = byId.get(e.to)!;
            const reverse = loopEdges.some((o) => o.from === e.to && o.to === e.from);
            const mx = (a.x + b.x) / 2;
            const my = (a.y + b.y) / 2;
            const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
            const bend = reverse ? 28 : 12;
            const cx = mx + (-(b.y - a.y) / len) * bend;
            const cy = my + ((b.x - a.x) / len) * bend;
            const p1 = clip(a, cx, cy);
            const p2 = clip(b, cx, cy);
            const hl = focusEdges.has(edgeKey(e.from, e.to));
            const dim = focusLoop && !hl;
            const strength = values[e.from] ?? 0;
            const cls = hl ? 'hl' : e.polarity === '+' ? 'pos' : 'neg';
            return (
              <g key={edgeKey(e.from, e.to)} className={`cld-edge ${cls} ${dim ? 'dim' : ''}`}>
                <path
                  d={`M${p1.x},${p1.y} Q${cx},${cy} ${p2.x},${p2.y}`}
                  strokeWidth={hl ? 3 : 1 + 2.5 * strength}
                  markerEnd={`url(#arr-${cls})`}
                />
                <text x={cx + (p2.x - cx) * 0.45} y={cy + (p2.y - cy) * 0.45 - 4} className="pol">
                  {e.polarity}
                </text>
                {e.delayed && (
                  <text x={cx} y={cy + 4} className="delay" textAnchor="middle">
                    ‖
                  </text>
                )}
              </g>
            );
          })}
          {loopNodes.map((n) => {
            const v = values[n.id] ?? 0;
            const hue = n.id === 'H' || n.id === 'fatigue' || n.id === 'G' || n.id === 'fail' ? 0 : n.kind === 'control' ? 212 : n.kind === 'output' ? 220 : 145;
            const inLoop = focusLoop?.path.includes(n.id);
            return (
              <g key={n.id} className={`cld-node k-${n.kind} ${focusLoop && !inLoop ? 'dim' : ''}`}>
                <rect x={n.x - nodeW(n) / 2} y={n.y - NODE_H / 2} width={nodeW(n)} height={NODE_H} rx={n.kind === 'scene' ? 15 : 6} fill={heatColor(v, hue)} />
                <text x={n.x} y={n.y + 4} textAnchor="middle" className={v > 0.6 ? 'light' : ''}>
                  {n.label}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
      <aside className="card loop-list">
        <h3>ループの活性度（{t + 1} 週目）</h3>
        {causalLoops.map((l) => {
          const a = activity[l.id];
          return (
            <button key={l.id} className={`loop-item ${focus === l.id ? 'active' : ''}`} onClick={() => setFocus(focus === l.id ? null : l.id)}>
              <div className="loop-head">
                <span className={`lt lt-${l.type}`}>{l.id}</span>
                <b>{l.name}</b>
              </div>
              <Bar value={a.strength} color={l.type === 'R' ? '#2f8f5b' : '#d64545'} negative={a.reversed} />
              <small>
                {a.reversed ? '⚠ 逆回転（悪循環）として作用中。' : ''}
                {l.description}
              </small>
            </button>
          );
        })}
      </aside>
    </div>
  );
}
