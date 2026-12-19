import { useState } from 'react';
import { controlSceneLinks } from '../model/controls';
import { axisExplanation, quadrantIntro, quadrantOrder, sceneDetails } from '../model/sceneDetail';
import { roleLabel, scenes } from '../model/scenes';
import {
  guardedSceneLinks,
  sceneScope,
  sceneScopeLabel,
  STATE_THRESHOLD,
  statesOfScene,
  targetStates,
  type StateId,
} from '../model/scope';
import type { SceneId } from '../model/types';
import type { SimResult } from '../sim/types';

const lastOf = (r: SimResult) => r.states[r.states.length - 1];
const sceneOf = (id: SceneId) => scenes.find((s) => s.id === id)!;
const stateOf = (id: StateId) => targetStates.find((t) => t.id === id)!;
const polarityShort = { approach: '獲得・接近', avoid: '回避・解消' } as const;
const targetShort = { self: '自己', other: '他者・世界' } as const;
const quadClass = (id: SceneId) => `q-${sceneOf(id).target}-${sceneOf(id).polarity}`;

function Delta({ now, base, label = '観測' }: { now: number; base: number; label?: string }) {
  const cls = now > base + 0.02 ? 'up-t' : now < base - 0.02 ? 'down-t' : '';
  return (
    <span className="delta">
      {label}：現状 {base.toFixed(2)} → 現在の設計 <b className={cls}>{now.toFixed(2)}</b>
    </span>
  );
}

/* ---------------------------------------------------------------- */
/* S1〜S10：能動的に動くときの感情状態（俯瞰的な分解）                      */
/* ---------------------------------------------------------------- */
export function SceneDetailSection({ result, baseline, step }: { result: SimResult; baseline: SimResult; step: number }) {
  const now = lastOf(result).x;
  const base = lastOf(baseline).x;

  return (
    <section className="card">
      <div className="sec-head">
        <div className="step">{step}</div>
        <div>
          <h2>能動的に動くときの感情状態：10のコア・シーン（S1〜S10）</h2>
          <p className="lead">{axisExplanation.role}</p>
        </div>
      </div>

      <div className="axis-box">
        <div>
          <b>対象の軸</b>
          <span>エネルギーが「自己（内側）」に向くか、「他者・世界（外側）」に向くか</span>
        </div>
        <i>×</i>
        <div>
          <b>極性の軸</b>
          <span>ポジティブな状態を目指す「獲得・接近」か、ネガティブな状態をなくす「回避・解消」か</span>
        </div>
        <i>＝</i>
        <div>
          <b>4象限・10シーン</b>
          <span>{axisExplanation.result.replace('この2軸を掛け合わせると、', '')}</span>
        </div>
      </div>
      <p className="muted small">{axisExplanation.sdt}</p>

      <div className="legend-row">
        <span>
          <i className="role-dot role-ignition" />
          点火：行動の初速を生む
        </span>
        <span>
          <i className="role-dot role-dual" />
          両用：点火にも持続にもなる
        </span>
        <span>
          <i className="role-dot role-cruise" />
          持続：自律循環を維持する
        </span>
        <span className="sep">｜</span>
        <span className="muted">システムでの扱い：</span>
        {(['main', 'assist', 'limit'] as const).map((k) => (
          <span key={k} className={`chip sc-${k}`} title={sceneScopeLabel[k].desc}>
            {sceneScopeLabel[k].name}：{sceneScopeLabel[k].desc}
          </span>
        ))}
      </div>

      {quadrantOrder.map((q) => (
        <div key={q.key} className={`quad-block ${q.key}`}>
          <div className="quad-head">
            <h3>{quadrantIntro[q.key].title}</h3>
            <p>{quadrantIntro[q.key].text}</p>
          </div>
          <div className="scene-cards">
            {q.scenes.map((id) => {
              const sc = sceneOf(id);
              const d = sceneDetails[id];
              const links = statesOfScene(id);
              const drivers = controlSceneLinks.filter((l) => l.scene === id);
              return (
                <article key={id} className="scene-card">
                  <header>
                    <span className="sid">{id}</span>
                    <h4>{sc.name}</h4>
                    <span className={`tag role-tag role-${sc.role}`}>{roleLabel[sc.role]}</span>
                    <span className={`chip sc-${sceneScope[id].scope}`}>{sceneScopeLabel[sceneScope[id].scope].name}</span>
                  </header>
                  <p className="voice">「{sc.example.replace(/^「|」$/g, '')}」</p>
                  <dl>
                    <dt>感情状態</dt>
                    <dd>{d.feeling}</dd>
                    <dt>現場での現れ方</dt>
                    <dd>{d.atWork}</dd>
                    <dt>エネルギーの性質</dt>
                    <dd>{sc.energy}</dd>
                    <dt>この感情状態が起きやすくなる条件（アプローチ）</dt>
                    <dd>{d.aim}</dd>
                    <dt>阻害・過剰のとき</dt>
                    <dd className="risk">{d.risk}</dd>
                    <dt>この感情を駆動する操作量</dt>
                    <dd>
                      {drivers.length === 0 ? (
                        <small className="muted">—</small>
                      ) : (
                        drivers.map((l) => (
                          <span key={l.control} className="chip u">
                            {l.control} {l.strength === 2 ? '◎' : '○'}
                          </span>
                        ))
                      )}
                    </dd>
                    <dt>働きかけるシステム要求</dt>
                    <dd>
                      {links.map((l) => (
                        <span key={l.state} className={`chip t ${l.kind === 'guarded' ? 'guarded' : ''}`} title={stateOf(l.state).name}>
                          {l.state} {stateOf(l.state).name}
                          {l.kind === 'guarded' ? '（上限管理）' : ''}
                        </span>
                      ))}
                    </dd>
                  </dl>
                  <footer>
                    <span className="mini-bar">
                      <i style={{ width: `${Math.min(1, now[id]) * 100}%` }} />
                      <b style={{ left: `${Math.min(1, base[id]) * 100}%` }} />
                    </span>
                    <Delta now={now[id]} base={base[id]} label="観測（52週後の活性度）" />
                  </footer>
                </article>
              );
            })}
          </div>
        </div>
      ))}
      <p className="muted small">
        ※ 「感情状態」「現場での現れ方」「起きやすくなる条件」「阻害・過剰のとき」は、設計書のエネルギー特性と失敗モードを実務の言葉に展開したもので、設計判断を含みます（<code>src/model/sceneDetail.ts</code>）。バーは観測値で、縦線が現状です。S は要求ではないので、達成・未達の判定は行いません。
      </p>
    </section>
  );
}

/* ---------------------------------------------------------------- */
/* S（左：俯瞰）← T（右：アプローチ）の図解                              */
/* ---------------------------------------------------------------- */
const S_X = 10;
const S_W = 340;
const T_X = 650;
const T_W = 360;
const S_H = 52;
const PITCH = 60;
const T_H = 96;
const GAP = 26;
const TOP = 66;

interface Row {
  id: SceneId;
  kind: 'core' | 'guarded';
  y: number;
}
interface Group {
  t: StateId;
  top: number;
  h: number;
  center: number;
  rows: Row[];
}

function buildLayout(): { groups: Group[]; height: number } {
  let y = TOP;
  const groups: Group[] = targetStates.map((t) => {
    const rows: { id: SceneId; kind: 'core' | 'guarded' }[] = [
      ...t.scenes.map((id) => ({ id, kind: 'core' as const })),
      ...guardedSceneLinks.filter((g) => g.state === t.id).map((g) => ({ id: g.scene, kind: 'guarded' as const })),
    ];
    const listH = rows.length > 0 ? rows.length * PITCH - (PITCH - S_H) : 0;
    const h = Math.max(listH, T_H);
    const g: Group = {
      t: t.id,
      top: y,
      h,
      center: y + h / 2,
      rows: rows.map((r, i) => ({ ...r, y: y + (h - listH) / 2 + i * PITCH })),
    };
    y += h + GAP;
    return g;
  });
  return { groups, height: y - GAP + 24 };
}

const layout = buildLayout();

type Sel = { kind: 'S' | 'T'; id: string } | null;

export function SceneToStateSection({ result, baseline, step }: { result: SimResult; baseline: SimResult; step: number }) {
  const [sel, setSel] = useState<Sel>({ kind: 'T', id: 'T4' });
  const sNow = lastOf(result).x;
  const sBase = lastOf(baseline).x;
  const tNow = result.summary.stateIndicators;
  const tBase = baseline.summary.stateIndicators;

  const edgeOn = (s: SceneId, t: StateId) => !sel || (sel.kind === 'S' ? sel.id === s : sel.id === t);
  const nodeOnS = (s: SceneId) => !sel || (sel.kind === 'S' ? sel.id === s : statesOfScene(s).some((l) => l.state === sel.id));
  const nodeOnT = (t: StateId) => !sel || (sel.kind === 'T' ? sel.id === t : statesOfScene(sel.id as SceneId).some((l) => l.state === t));

  const selS = sel?.kind === 'S' ? sceneOf(sel.id as SceneId) : undefined;
  const selT = sel?.kind === 'T' ? stateOf(sel.id as StateId) : undefined;
  const emptySceneNote: Partial<Record<StateId, [string, string, string]>> = {
    T2: ['T2 が直接起こす感情状態はない', 'T2 は感情ではなく環境の状態（時間・予算・手間）。', 'S1・S2 が立ち上がっても T2 が低いと無力感に転じる。'],
    T7: ['T7 が直接起こす感情状態はない', 'T7 は感情ではなく、負荷が持続可能であるという環境の状態。', 'S2・S6・S9 が余白を超えると、疲弊に転じて持続が切れる。'],
    T8: ['T8 が直接起こす感情状態はない', 'T8 は、試した結果から次の課題が見つかる通り道。', '持続の S から、次の違和感や問いへ戻る輪を支える。'],
  };
  const emptySceneDetail: Partial<Record<StateId, string>> = {
    T2: 'T2 は感情ではなく、S を行動に変換する「門」としての環境の状態。T1 が高く T2 が低いと、見えるのに動けない状態になり、無力感が蓄積する（IF-13）。',
    T7: 'T7 は感情ではなく、負荷が持続可能であるという環境の状態。危機感・是正・貢献が余白を超えると、疲弊に転じて持続が切れる。',
    T8: 'T8 は感情ではなく、試した結果を振り返り、次の課題を自分で見つけて次の試行へつなげる通り道としての環境の状態。感情の遷移（仮説）の再点火（持続の S から、次の違和感や問いへ）が起きる条件を述べる。',
  };

  return (
    <section className="card">
      <div className="sec-head">
        <div className="step">{step}</div>
        <div>
          <h2>感情状態 S（俯瞰）と、それを起こすアプローチ T（システム要求）</h2>
          <p className="lead">
            左は、能動的に動くときの10の感情状態 S。右は、その感情状態が起きやすくなると考えるアプローチ、すなわちシステム要求 T。矢印は「T を整えれば S が起きる」という設計上の仮説で、要求ではない。T の値は S を含まず、環境側の量（実効操作量・設計パラメータ）から求める検証指標。S の値は、その仮説が当たっているかを確かめる観測である。
          </p>
        </div>
      </div>

      <div className="causal-layout">
        <div className="scroll-x">
          <svg viewBox={`0 0 1030 ${layout.height}`} width="100%" style={{ minWidth: 900 }} className="s2t">
            <defs>
              <marker id="s2t-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto">
                <path d="M0,0 L10,5 L0,10 z" fill="#4f7fd6" />
              </marker>
              <marker id="s2t-arrow-g" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto">
                <path d="M0,0 L10,5 L0,10 z" fill="#d08a1e" />
              </marker>
            </defs>

            <text x={S_X + S_W / 2} y={24} textAnchor="middle" className="col-head">
              俯瞰：能動時の感情状態 S（10）
            </text>
            <text x={S_X + S_W / 2} y={42} textAnchor="middle" className="col-sub">
              人の内部状態。要求ではなく観測対象
            </text>
            <text x={T_X + T_W / 2} y={24} textAnchor="middle" className="col-head">
              アプローチ：システム要求 T（{targetStates.length}）
            </text>
            <text x={T_X + T_W / 2} y={42} textAnchor="middle" className="col-sub">
              検証できる状態。基準 {STATE_THRESHOLD}（仮置き）
            </text>
            <text x={(S_X + S_W + T_X) / 2} y={32} textAnchor="middle" className="col-sub mid">
              ← 起こす（仮説）
            </text>

            {layout.groups.map((g) =>
              g.rows.map((r) => {
                const sc = sceneOf(r.id);
                const xS = S_X + S_W;
                const yS = r.y + S_H / 2;
                const on = edgeOn(r.id, g.t);
                const guarded = r.kind === 'guarded';
                const mx = (xS + T_X) / 2;
                return (
                  <path
                    key={`${r.id}-${g.t}`}
                    d={`M${T_X},${g.center} C${mx},${g.center} ${mx},${yS} ${xS + 2},${yS}`}
                    className={`s2t-edge ${guarded ? 'guarded' : ''} ${sel ? (on ? 'on' : 'dim') : ''}`}
                    markerEnd={guarded ? 'url(#s2t-arrow-g)' : 'url(#s2t-arrow)'}
                  >
                    <title>{`${g.t} → ${sc.id}${guarded ? '（上限管理つき）' : ''}（仮説）`}</title>
                  </path>
                );
              }),
            )}

            {layout.groups.map((g) =>
              g.rows.map((r) => {
                const sc = sceneOf(r.id);
                const guarded = r.kind === 'guarded';
                const v = sNow[r.id];
                const b = sBase[r.id];
                const w = S_W - 24;
                return (
                  <g
                    key={`s-${g.t}-${r.id}`}
                    className={`s2t-node s ${quadClass(r.id)} ${guarded ? 'guarded' : ''} ${nodeOnS(r.id) ? '' : 'dim'} ${sel?.id === r.id ? 'sel' : ''}`}
                    onClick={() => setSel(sel?.id === r.id ? null : { kind: 'S', id: r.id })}
                  >
                    <rect x={S_X} y={r.y} width={S_W} height={S_H} rx={9} className="node-box" />
                    <text x={S_X + 12} y={r.y + 20} className="n-name">
                      <tspan className="n-id">{r.id}</tspan> {sc.name}
                    </text>
                    <text x={S_X + 12} y={r.y + 36} className="n-sub">
                      {roleLabel[sc.role]}・{targetShort[sc.target]} × {polarityShort[sc.polarity]}・{sceneScopeLabel[sceneScope[r.id].scope].name}
                    </text>
                    <rect x={S_X + 12} y={r.y + 42} width={w} height={4} rx={2} className="bar-bg" />
                    <rect x={S_X + 12} y={r.y + 42} width={w * Math.min(1, v)} height={4} rx={2} className="bar-now" />
                    <rect x={S_X + 12 + w * Math.min(1, b) - 1} y={r.y + 40} width={2} height={8} className="bar-base" />
                    <text x={S_X + S_W - 12} y={r.y + 20} textAnchor="end" className="n-val">
                      {v.toFixed(2)}
                    </text>
                  </g>
                );
              }),
            )}

            {layout.groups.map((g) => {
              const note = emptySceneNote[g.t];
              if (!note || g.rows.length > 0) return null;
              return (
                <g key={`note-${g.t}`} className="s2t-node note">
                  <rect x={S_X} y={g.top + (g.h - 70) / 2} width={S_W} height={70} rx={9} className="note-box" />
                  <text x={S_X + 12} y={g.top + g.h / 2 - 14} className="n-sub strong">
                    {note[0]}
                  </text>
                  <text x={S_X + 12} y={g.top + g.h / 2 + 2} className="n-sub">
                    {note[1]}
                  </text>
                  <text x={S_X + 12} y={g.top + g.h / 2 + 17} className="n-sub">
                    {note[2]}
                  </text>
                </g>
              );
            })}

            {layout.groups.map((g) => {
              const t = stateOf(g.t);
              const y = g.center - T_H / 2;
              const v = tNow[t.id];
              const b = tBase[t.id];
              const w = T_W - 24;
              const ok = v >= STATE_THRESHOLD;
              return (
                <g
                  key={`t-${t.id}`}
                  className={`s2t-node t ${ok ? 'ok' : 'ng'} ${nodeOnT(t.id) ? '' : 'dim'} ${sel?.id === t.id ? 'sel' : ''}`}
                  onClick={() => setSel(sel?.id === t.id ? null : { kind: 'T', id: t.id })}
                >
                  <rect x={T_X} y={y} width={T_W} height={T_H} rx={9} className="node-box" />
                  <text x={T_X + 12} y={y + 21} className="n-name">
                    <tspan className="n-id">{t.id}</tspan> {t.name}
                  </text>
                  <text x={T_X + T_W - 12} y={y + 21} textAnchor="end" className={`n-verdict ${ok ? 'up' : 'down'}`}>
                    {ok ? '検証 ✓' : '検証 ✗'}
                  </text>
                  <text x={T_X + 12} y={y + 40} className="n-sub">
                    指標：{t.indicatorShort}
                  </text>
                  <text x={T_X + 12} y={y + 58} className="n-sub">
                    現状 {b.toFixed(2)} → 現在の設計 <tspan className={ok ? 'up' : 'down'}>{v.toFixed(2)}</tspan>
                  </text>
                  <rect x={T_X + 12} y={y + 70} width={w} height={5} rx={2.5} className="bar-bg" />
                  <rect x={T_X + 12} y={y + 70} width={w * Math.min(1, v)} height={5} rx={2.5} className="bar-now" />
                  <rect x={T_X + 12 + w * Math.min(1, b) - 1} y={y + 67} width={2} height={11} className="bar-base" />
                  <rect x={T_X + 12 + w * STATE_THRESHOLD - 1} y={y + 64} width={2} height={17} className="bar-thr" />
                </g>
              );
            })}
          </svg>
          <div className="legend-row small">
            <span>
              <i className="line-sample" />
              実線：T が主として働きかける S（仮説）
            </span>
            <span>
              <i className="line-sample guarded" />
              破線：上限管理つきで関与する S（積極的には狙わない）
            </span>
            <span>ノードの色＝象限（緑：自己×獲得／青：他者×獲得／橙：自己×回避／赤：他者×回避）</span>
            <span>T のバー：細線＝現状、赤線＝検証基準</span>
          </div>
        </div>

        <aside className="causal-panel">
          {selS && (
            <>
              <h3>
                <span className="sid">{selS.id}</span>
                {selS.name}
              </h3>
              <p>{sceneDetails[selS.id].feeling}</p>
              <dl>
                <dt>この感情状態に働きかけるシステム要求（仮説）</dt>
                <dd>
                  <ul className="plain">
                    {statesOfScene(selS.id).map((l) => (
                      <li key={l.state} className={l.kind === 'guarded' ? 'guard' : ''}>
                        <b>
                          {l.state} {stateOf(l.state).name}
                        </b>
                        {l.kind === 'guarded' && <span className="ref">上限管理</span>}
                        <small>
                          {l.kind === 'core'
                            ? `${l.state} を整えると、この感情状態が起きやすくなると考える。`
                            : guardedSceneLinks.find((g) => g.scene === selS.id && g.state === l.state)!.note}
                        </small>
                      </li>
                    ))}
                  </ul>
                </dd>
                <dt>起きやすくなる条件（アプローチ）</dt>
                <dd>{sceneDetails[selS.id].aim}</dd>
                <dt>システムでの扱い</dt>
                <dd>
                  <b>{sceneScopeLabel[sceneScope[selS.id].scope].name}</b>：{sceneScope[selS.id].note}
                </dd>
              </dl>
            </>
          )}
          {selT && (
            <>
              <h3>
                <span className="sid">{selT.id}</span>
                {selT.name}
              </h3>
              <p>{selT.statement}</p>
              <dl>
                <dt>働きかける感情状態 S（仮説・上位の俯瞰）</dt>
                <dd>
                  {selT.scenes.length === 0 && guardedSceneLinks.every((g) => g.state !== selT.id) ? (
                    <small className="muted">なし。{emptySceneDetail[selT.id] ?? ''}</small>
                  ) : (
                    <ul className="plain">
                      {selT.scenes.map((id) => (
                        <li key={id}>
                          <b>
                            {id} {sceneOf(id).name}
                          </b>
                          <small>{sceneDetails[id].feeling}</small>
                        </li>
                      ))}
                      {guardedSceneLinks
                        .filter((g) => g.state === selT.id)
                        .map((g) => (
                          <li key={g.scene} className="guard">
                            <b>
                              {g.scene} {sceneOf(g.scene).name}
                            </b>
                            <span className="ref">上限管理</span>
                            <small>{g.note}</small>
                          </li>
                        ))}
                    </ul>
                  )}
                </dd>
                <dt>検証指標（環境側。S は含まない）</dt>
                <dd>
                  <code>{selT.indicator}</code>
                </dd>
                <dt>現場で測るなら（例）</dt>
                <dd>
                  <ul className="plain">
                    {selT.observables.map((o) => (
                      <li key={o}>{o}</li>
                    ))}
                    <li>知覚：{selT.perception}</li>
                  </ul>
                </dd>
                <dt>なぜ必要か</dt>
                <dd>{selT.why}</dd>
              </dl>
            </>
          )}
          {!sel && <p className="muted">S または T を選択すると、対応関係を強調します。</p>}
        </aside>
      </div>
    </section>
  );
}
