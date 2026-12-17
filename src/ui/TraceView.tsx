import { useMemo, useState } from 'react';
import { controls } from '../model/controls';
import { physicalElements, physicalKindLabel } from '../model/physical';
import { functions, logicalInterfaces, logicalSubsystems, requirements } from '../model/rflp';
import { buildTraceGraph, requirementKindLabel, traceClosure, type TraceLayer, type TraceNode } from '../model/traceability';

const LAYERS: { id: TraceLayer; title: string }[] = [
  { id: 'R', title: 'R 要求・制約' },
  { id: 'F', title: 'F 機能' },
  { id: 'L', title: 'L 論理サブシステム' },
  { id: 'M', title: '操作量 u ／ インターフェース IF' },
  { id: 'P', title: 'P 物理（施策）' },
];

const COL_W = 210;
const GAP = 80;
const ROW_H = 44;
const BOX_H = 34;
const TOP = 34;

function detail(id: string): { title: string; lines: [string, string][] } | null {
  const r = requirements.find((x) => x.id === id);
  if (r) return { title: `${r.id} ${r.name}`, lines: [['種別', requirementKindLabel[r.kind]], ['内容', r.text], ...(r.parent ? ([['導出元', r.parent]] as [string, string][]) : []), ['検証基準', r.verification]] };
  const f = functions.find((x) => x.id === id);
  if (f) return { title: `${f.id} ${f.name}（${f.nameEn}）`, lines: [['内容', f.description], ['満たす要求', f.satisfies.join(', ')]] };
  const l = logicalSubsystems.find((x) => x.id === id);
  if (l) return { title: `${l.id} ${l.name}`, lines: [['範囲', l.scope], ['担う機能', l.performs.join(', ')]] };
  const u = controls.find((x) => x.id === id);
  if (u)
    return {
      title: `${u.id} ${u.name}（${u.nameEn}）`,
      lines: [['内容', u.description], ['保持する論理', u.logical.join(', ')], ['失敗モード', u.failureMode]],
    };
  const i = logicalInterfaces.find((x) => x.id === id);
  if (i)
    return {
      title: `${i.id} ${i.pair.join(' × ')}${i.source === 'derived' ? '（N²分析で補完）' : ''}`,
      lines: [['失敗モード', i.failureMode], ['設計解', i.design]],
    };
  const p = physicalElements.find((x) => x.id === id);
  if (p) {
    const effects = [
      ...Object.entries(p.controlEffects).map(([k, v]) => `${k} +${v}`),
      ...p.design.map((e) => `${e.param} ${e.op} ${String(e.value)}`),
      ...(p.pulses ?? []).map((x) => `${x.control} 単発 +${x.amount}（${x.interval}週ごと）`),
    ];
    return {
      title: `${p.id} ${p.name}`,
      lines: [['区分', physicalKindLabel[p.kind]], ['内容', p.description], ['実現する論理', p.realizes.join(', ')], ['作用', effects.join(' / ') || '—']],
    };
  }
  return null;
}

export function TraceView({ activeMeasures }: { activeMeasures: string[] }) {
  const { nodes, edges } = useMemo(buildTraceGraph, []);
  const [selected, setSelected] = useState<string | null>('P12');

  const pos = useMemo(() => {
    const m = new Map<string, { x: number; y: number; node: TraceNode }>();
    LAYERS.forEach((layer, ci) => {
      nodes
        .filter((n) => n.layer === layer.id)
        .forEach((n, ri) => m.set(n.id, { x: ci * (COL_W + GAP) + 10, y: TOP + ri * ROW_H, node: n }));
    });
    return m;
  }, [nodes]);

  const height = TOP + Math.max(...LAYERS.map((l) => nodes.filter((n) => n.layer === l.id).length)) * ROW_H + 10;
  const width = LAYERS.length * (COL_W + GAP) - GAP + 20;
  const closure = selected ? traceClosure(selected, edges) : null;
  const info = selected ? detail(selected) : null;

  return (
    <div className="trace">
      <p className="muted">
        ノードをクリックすると、要求側（上流）と実装側（下流）へ辿れる要素をハイライトします。実線の枠はシミュレーションで現在選択中の施策です。
      </p>
      <div className="trace-layout">
        <div className="card scroll-x">
          <svg viewBox={`0 0 ${width} ${height}`} width="100%" style={{ minWidth: 900 }}>
            {LAYERS.map((l, ci) => (
              <text key={l.id} x={ci * (COL_W + GAP) + 10 + COL_W / 2} y={18} textAnchor="middle" className="col-title">
                {l.title}
              </text>
            ))}
            {edges.map((e) => {
              const a = pos.get(e.from);
              const b = pos.get(e.to);
              if (!a || !b) return null;
              const on = closure ? closure.has(e.from) && closure.has(e.to) : false;
              const x1 = a.x;
              const y1 = a.y + BOX_H / 2;
              const x2 = b.x + COL_W;
              const y2 = b.y + BOX_H / 2;
              const mx = (x1 + x2) / 2;
              return (
                <path
                  key={`${e.from}-${e.to}`}
                  d={`M${x1},${y1} C${mx},${y1} ${mx},${y2} ${x2},${y2}`}
                  className={`trace-edge kind-${e.kind} ${on ? 'on' : closure ? 'dim' : ''}`}
                />
              );
            })}
            {[...pos.values()].map(({ x, y, node }) => {
              const on = closure?.has(node.id);
              const active = activeMeasures.includes(node.id);
              const kind = node.layer === 'P' ? node.sub : node.layer === 'M' ? (node.id.startsWith('IF') ? 'if' : 'u') : node.layer;
              return (
                <g
                  key={node.id}
                  className={`trace-node t-${kind} ${on ? 'on' : closure ? 'dim' : ''} ${selected === node.id ? 'sel' : ''} ${active ? 'active' : ''}`}
                  onClick={() => setSelected(selected === node.id ? null : node.id)}
                >
                  <rect x={x} y={y} width={COL_W} height={BOX_H} rx={6} />
                  <text x={x + 8} y={y + 14} className="tn-id">
                    {node.id}
                  </text>
                  <text x={x + 8} y={y + 28} className="tn-label">
                    {node.label.length > 16 ? `${node.label.slice(0, 16)}…` : node.label}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
        <aside className="card detail">
          {info ? (
            <>
              <h3>{info.title}</h3>
              <dl>
                {info.lines.map(([k, v]) => (
                  <div key={k}>
                    <dt>{k}</dt>
                    <dd>{v}</dd>
                  </div>
                ))}
              </dl>
              {closure && (
                <p className="muted small">
                  追跡される要素：{[...closure].filter((x) => x !== selected).join(', ')}
                </p>
              )}
            </>
          ) : (
            <p className="muted">ノードを選択してください。</p>
          )}
          <div className="legend-block">
            <div><i className="sw t-mvp" />MVP施策</div>
            <div><i className="sw t-conventional" />従来型施策</div>
            <div><i className="sw t-antipattern" />アンチパターン</div>
            <div><i className="sw t-if" />インターフェース（L×L）</div>
          </div>
        </aside>
      </div>
    </div>
  );
}
