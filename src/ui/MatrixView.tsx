import { controls, controlSceneLinks } from '../model/controls';
import { logicalInterfaces, logicalSubsystems } from '../model/rflp';
import { quadrantLabel, roleLabel, scenes } from '../model/scenes';
import type { Polarity, Target } from '../model/types';
import { interfaceHealth } from '../sim/diagnose';
import type { SimResult } from '../sim/types';
import { Bar, heatColor } from './charts';

const QUADS: { target: Target; polarity: Polarity }[] = [
  { target: 'self', polarity: 'approach' },
  { target: 'other', polarity: 'approach' },
  { target: 'self', polarity: 'avoid' },
  { target: 'other', polarity: 'avoid' },
];

const ROLE_ORDER = { ignition: 0, dual: 1, cruise: 2 } as const;
const orderedScenes = [...scenes].sort((a, b) => ROLE_ORDER[a.role] - ROLE_ORDER[b.role]);

export function MatrixView({ result }: { result: SimResult }) {
  const last = result.states[result.states.length - 1];
  const health = interfaceHealth(result.config);

  return (
    <div className="matrix">
      <section className="card">
        <h2>10のコア・シーン（アクターの内部状態 x）</h2>
        <p className="muted">対象（自己／他者・世界）× 極性（獲得・接近／回避・解消）の4象限。バーは現在の設計で52週後に到達する活性度。</p>
        <div className="quad-grid">
          <div className="axis-label top">獲得・接近</div>
          <div className="axis-label bottom">回避・解消</div>
          {QUADS.map((q) => (
            <div key={`${q.target}-${q.polarity}`} className={`quad q-${q.target}-${q.polarity}`}>
              <h4>{quadrantLabel[`${q.target}-${q.polarity}`]}</h4>
              {scenes
                .filter((s) => s.target === q.target && s.polarity === q.polarity)
                .map((s) => (
                  <div key={s.id} className="scene-row" title={`${s.energy}\n例：${s.example}`}>
                    <span className={`role role-${s.role}`}>{roleLabel[s.role]}</span>
                    <span className="scene-name">
                      {s.id} {s.name}
                    </span>
                    <Bar value={last.x[s.id]} color={s.role === 'cruise' ? '#2f8f5b' : s.role === 'dual' ? '#8a6bd1' : '#e08a1e'} />
                    <span className="num">{last.x[s.id].toFixed(2)}</span>
                  </div>
                ))}
            </div>
          ))}
        </div>
      </section>

      <section className="card">
        <h2>制御対象 u × 心理的シーン x の相互作用マトリクス</h2>
        <p className="muted">
          ◎＝主駆動、○＝補助。セルの濃さは現在の設計での<b>実効駆動量</b>（結合係数 × 実効操作量）。u4 は「実際に返ってきたフィードバック」でしか作用しないため、行動が起きないと濃くならない。
        </p>
        <div className="scroll-x">
          <table className="uxs">
            <thead>
              <tr>
                <th rowSpan={2}>制御対象（操作変数）</th>
                <th rowSpan={2}>実効値</th>
                <th colSpan={4} className="role-h role-ignition">点火</th>
                <th colSpan={2} className="role-h role-dual">両用</th>
                <th colSpan={4} className="role-h role-cruise">持続</th>
                <th rowSpan={2}>設計ミスによる負の干渉（失敗モード）</th>
              </tr>
              <tr>
                {orderedScenes.map((s) => (
                  <th key={s.id} className="scene-h" title={s.name}>
                    {s.id}
                    <small>{s.name.split('・')[0]}</small>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {controls.map((u) => {
                const sig = last.uEff[u.id];
                return (
                  <tr key={u.id}>
                    <th className="u-h">
                      {u.id} {u.name}
                    </th>
                    <td className="num">{sig.toFixed(2)}</td>
                    {orderedScenes.map((s) => {
                      const link = controlSceneLinks.find((l) => l.control === u.id && l.scene === s.id);
                      if (!link) return <td key={s.id} className="cell empty" />;
                      const w = link.strength === 2 ? 0.9 : 0.45;
                      return (
                        <td key={s.id} className="cell" style={{ background: heatColor(w * sig * 1.4) }} title={`実効駆動 ${(w * sig).toFixed(2)}`}>
                          {link.strength === 2 ? '◎' : '○'}
                        </td>
                      );
                    })}
                    <td className="fm">{u.failureMode}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <section className="card">
        <h2>N² 図：論理サブシステム間のインターフェース</h2>
        <p className="muted">
          対角が論理サブシステム、非対角がペア間の干渉。色は現在の設計での整合度（緑＝整合、赤＝負の干渉）。単体で優れた施策でも、ここで負の干渉を起こせば系全体は「現状維持」に収束する。
        </p>
        <div className="n2" style={{ gridTemplateColumns: `repeat(${logicalSubsystems.length}, 1fr)` }}>
          {logicalSubsystems.map((row, ri) =>
            logicalSubsystems.map((col, ci) => {
              if (ri === ci)
                return (
                  <div key={`${ri}-${ci}`} className="n2-diag">
                    <b>{row.id}</b>
                    <span>{row.name}</span>
                    <small>{row.scope}</small>
                  </div>
                );
              const itf = logicalInterfaces.find((i) => i.pair.includes(row.id) && i.pair.includes(col.id));
              if (!itf) return <div key={`${ri}-${ci}`} className="n2-cell empty" />;
              const h = health[itf.id];
              const hue = Math.round(h.health * 120);
              if (ri > ci)
                return (
                  <div key={`${ri}-${ci}`} className="n2-cell mirror" style={{ borderColor: `hsl(${hue} 60% 45%)` }}>
                    {itf.id}
                    <small>整合度 {h.health.toFixed(2)}</small>
                  </div>
                );
              return (
                <div key={`${ri}-${ci}`} className="n2-cell" style={{ borderColor: `hsl(${hue} 60% 45%)`, background: `hsl(${hue} 70% 96%)` }}>
                  <div className="n2-head">
                    <b>{itf.id}</b>
                    {itf.source === 'derived' && <span className="tag">補完</span>}
                    <span className="n2-health" style={{ color: `hsl(${hue} 60% 35%)` }}>
                      {h.health.toFixed(2)}
                    </span>
                  </div>
                  <p className="fm">✗ {itf.failureMode}</p>
                  <p className="ds">✓ {itf.design}</p>
                  <small className="muted">{h.note}</small>
                </div>
              );
            }),
          )}
        </div>
      </section>
    </div>
  );
}
