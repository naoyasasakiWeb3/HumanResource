import { useState } from 'react';
import { controls } from '../model/controls';
import { openIssues } from '../model/openIssues';
import { requirements, functions } from '../model/rflp';
import { scenes } from '../model/scenes';
import {
  disturbances,
  grandPurpose,
  outOfScope,
  sceneScope,
  STATE_THRESHOLD,
  stateLinks,
  targetStates,
  whyNotControlPeople,
  type StateId,
} from '../model/scope';
import { simulate } from '../sim/engine';
import { scenarioConfig, scenarios } from '../sim/scenarios';
import type { SimResult } from '../sim/types';
import { SceneDetailSection, SceneToStateSection } from './SceneStateSections';

const lastOf = (r: SimResult) => r.states[r.states.length - 1];
const run = (id: string) => simulate(scenarioConfig(scenarios.find((s) => s.id === id)!));
const baselineResult = run('baseline');
const quotaResult = run('quota');
const lectureResult = run('lecture');
const scenarioRuns = scenarios.map((sc) => ({ sc, r: simulate(scenarioConfig(sc)) }));
const vvJudge = (r: SimResult) => {
  const tAll = r.summary.stateChecks.every((c) => c.pass);
  const r0 = r.summary.checks[0].pass;
  if (tAll && r0) return { cls: 'ok', text: '整合：T を満たし、R0 も満たす' };
  if (tAll && !r0) return { cls: 'ng', text: '反証：T を満たしても R0 に届かない（T が不足）' };
  if (!tAll && r0) return { cls: 'warn', text: '要再考：T 未達でも R0 を満たす（T は必要条件でないかも）' };
  return { cls: 'mid', text: '整合：T 未達のとき R0 も未達' };
};
const vvProblems = scenarioRuns.filter(({ r }) => ['ng', 'warn'].includes(vvJudge(r).cls));

// ---- 因果図のレイアウト ----
const ROW = 92;
const U_X = 30;
const U_W = 250;
const T_X = 440;
const T_W = 290;
const R_X = 880;
const R_W = 200;
const rowY = (i: number) => 70 + i * ROW;
const U_H = 62;
const T_H = 74;
const cy = (i: number) => rowY(i) + U_H / 2;
/** R0 を T 列の中央に置く */
const R_I = Math.floor((targetStates.length - 1) / 2);
const SVG_H = Math.max(rowY(targetStates.length - 1) + T_H + 24, rowY(R_I) + U_H + 50 + 3 * 54 + 16);

const sceneName = (id: string) => scenes.find((s) => s.id === id)?.name ?? id;
const reqOf = (id: string) => requirements.find((r) => r.id === id);

type Selected = { kind: 'u' | 'T'; id: string } | null;

export function PurposeView({ result }: { result: SimResult }) {
  const [sel, setSel] = useState<Selected>({ kind: 'T', id: 'T3' });

  const now = result.summary.stateIndicators;
  const base = baselineResult.summary.stateIndicators;

  const isLinkOn = (l: (typeof stateLinks)[number]) =>
    !sel ? true : sel.kind === 'u' ? l.control === sel.id : l.state === sel.id;
  const nodeOn = (kind: 'u' | 'T', id: string) => {
    if (!sel) return true;
    if (sel.kind === kind) return sel.id === id;
    return stateLinks.some((l) => isLinkOn(l) && (kind === 'u' ? l.control === id : l.state === id));
  };

  const selState = sel?.kind === 'T' ? targetStates.find((t) => t.id === sel.id) : undefined;
  const selControl = sel?.kind === 'u' ? controls.find((u) => u.id === sel.id) : undefined;
  return (
    <div className="purpose">
      {/* 1. 大目的 */}
      <section className="card purpose-hero">
        <div className="step">1</div>
        <div className="hero-body">
          <h2>大目的</h2>
          <p className="ctx">{grandPurpose.context}</p>
          <p className="main-purpose">{grandPurpose.purpose}</p>
          <div className="chain">
            <span>企業価値（人が源泉）</span>
            <i>←</i>
            <span>人の能動的な行動が持続する</span>
            <i>←</i>
            <span className="hl">R0（最上位目的）：自律的な課題発見・仮説検証の維持（検証・評価手法は保留）</span>
            <i>←</i>
            <span className="hl">T1〜T8（システム要求）</span>
          </div>
        </div>
      </section>


      {/* 保留中・暫定の論点 */}
      <section className="card open-issues">
        <div className="oi-head">
          <h3>保留中・暫定の論点</h3>
          <span className="muted small">
            検証・評価手法は設計が難しいため、先にシステム設計を進める。ここに残した項目は、検証・評価手法の設計とともに決める。
          </span>
        </div>
        <ul>
          {openIssues.map((o) => (
            <li key={o.id}>
              <span className={`oi-badge ${o.status}`}>{o.status === 'on-hold' ? '保留' : '暫定'}</span>
              <div>
                <b>
                  {o.id} {o.title}
                </b>
                <span className="oi-rel">
                  {[...o.relates, ...(o.refs ?? [])].map((r) => (
                    <span key={r} className="chip">
                      {r}
                    </span>
                  ))}
                </span>
                <p>{o.detail}</p>
              </div>
            </li>
          ))}
        </ul>
      </section>

      {/* 2. 人を制御対象にしない */}
      <section className="card">
        <div className="sec-head">
          <div className="step">2</div>
          <div>
            <h2>制御対象は「人」ではなく、人を取り巻く環境と、そこで成立する状態</h2>
            <p className="lead">{grandPurpose.approach}</p>
          </div>
        </div>
        <div className="split">
          <div className="split-col no">
            <h3>やらない：人を直接動かす</h3>
            <p className="muted small">号令・講話・ノルマ・意識改革の研修。入力が「命令」になり、出力（人の内面）は外から操作できない。</p>
            <ul>
              {whyNotControlPeople.map((w) => (
                <li key={w.title}>
                  <b>{w.title}</b>
                  <span className="ref">{w.ref}</span>
                  <p>{w.text}</p>
                </li>
              ))}
            </ul>
          </div>
          <div className="split-col yes">
            <h3>やる：環境を設計し、状態を成立させる</h3>
            <p className="muted small">
              制御対象は操作量 u1〜u5（情報・摩擦・裁量・フィードバック・関係性）。入力は「選択肢・余白・情報」に限る（C1）。人はその結果として、ある状態に置かれる。
            </p>
            <ul className="u-list">
              {controls.map((u) => (
                <li key={u.id}>
                  <b>{u.id}</b> {u.name}
                  <small>{u.description}</small>
                </li>
              ))}
            </ul>
          </div>
        </div>
        <div className="evidence">
          <b>シミュレーションでの裏づけ</b>
          <span>
            ノルマ化（人を直接動かす）：行動率 {quotaResult.summary.meanActionLast12.toFixed(2)} は出るが、自律（S8）は{' '}
            {lastOf(baselineResult).x.S8.toFixed(2)} → <b className="ng-text">{lastOf(quotaResult).x.S8.toFixed(2)}</b>、疲弊{' '}
            <b className="ng-text">{lastOf(quotaResult).fatigue.toFixed(2)}</b>。
          </span>
          <span>
            講話・社内報（情報だけ入力）：無力感 {lastOf(baselineResult).helplessness.toFixed(2)} →{' '}
            <b className="ng-text">{lastOf(lectureResult).helplessness.toFixed(2)}</b>。動ける状態（T2）は変わらない。
          </span>
        </div>
      </section>

      {/* 3. 感情状態 S1〜S10 */}
      <SceneDetailSection result={result} baseline={baselineResult} step={3} />

      {/* 4. S → T */}
      <SceneToStateSection result={result} baseline={baselineResult} step={4} />

      {/* 5. システム要求 */}
      <section className="card">
        <div className="sec-head">
          <div className="step">5</div>
          <div>
            <h2>システム要求：目的の達成に、人をどのような状態に置く必要があるか</h2>
            <p className="lead">
              最上位目的 R0 から、8つのシステム要求 T1〜T8 を導出する。T は「人が置かれる状態」を、検証できる形で書いたもの。感情状態 S は人の内部状態で直接は保証できないため、要求にはしない。T を整えれば S が起き、R0 が満たされる、というのは設計上の仮説である。T6（能力と難易度）と T7（負荷の持続）は、S1〜S10 の精査で T1〜T5 に入らないと分かったため新設した。T8（試した結果から次の課題が見つかる）は、感情の遷移（仮説）の輪の戻り道を支える T が無いと分かったため新設した。
            </p>
          </div>
        </div>
        <div className="vv-box">
          <div>
            <b>検証（built right）</b>
            <span>T1〜T8 が満たされているか。環境側の指標で判定する。直近12週平均が <b>{STATE_THRESHOLD}</b> 以上（仮置き。実データで較正する）。</span>
          </div>
          <div>
            <b>妥当性確認（right system）</b>
            <span>T を満たしたとき、R0 と感情状態 S が実際に動くか。仮説が当たっているかを確かめる。ただし R0 の評価手法は保留中（OI-1）で、いまはシミュレーション上の暫定指標で代用している。</span>
          </div>
        </div>
        <div className="scroll-x">
          <table className="states">
            <thead>
              <tr>
                <th>システム要求</th>
                <th>要求文／なぜ必要か</th>
                <th>検証（指標・現場の観測・知覚）</th>
                <th>機能</th>
                <th>働きかける S（仮説）</th>
                <th>守る制約</th>
              </tr>
            </thead>
            <tbody>
              {targetStates.map((t) => (
                <tr key={t.id} onClick={() => setSel({ kind: 'T', id: t.id })} className={sel?.id === t.id ? 'active' : ''}>
                  <th>
                    <span className="sid">{t.id}</span>
                    {t.name}
                  </th>
                  <td>
                    {t.statement}
                    <small className="why">なぜ：{t.why}</small>
                  </td>
                  <td>
                    <div className="ind">
                      <code>{t.indicator}</code>
                    </div>
                    <ul className="plain obs">
                      {t.observables.map((o) => (
                        <li key={o}>{o}</li>
                      ))}
                      <li>知覚：{t.perception}</li>
                    </ul>
                  </td>
                  <td className="nowrap">
                    {functions
                      .filter((f) => f.satisfies.includes(t.id))
                      .map((f) => (
                        <span key={f.id} className="chip f" title={f.name}>
                          {f.id}
                        </span>
                      ))}
                  </td>
                  <td>
                    {t.scenes.length === 0 ? (
                      <small className="muted">なし（環境の状態）</small>
                    ) : (
                      t.scenes.map((s) => (
                        <span key={s} className={`chip sc-${sceneScope[s].scope}`} title={sceneName(s)}>
                          {s} {sceneName(s)}
                        </span>
                      ))
                    )}
                  </td>
                  <td className="nowrap">
                    {t.guards.length === 0 ? <small className="muted">—</small> : t.guards.map((c) => (
                      <span key={c} className="chip c" title={reqOf(c)?.name}>
                        {c}
                      </span>
                    ))}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="out-scope">
          <b>スコープ外（扱わない／やらない）</b>
          <ul>
            {outOfScope.map((o) => (
              <li key={o}>{o}</li>
            ))}
          </ul>
        </div>
        <p className="muted small">
          ※ T1〜T8 への分解、検証指標、検証基準 {STATE_THRESHOLD}、シーンの主役／補助／上限管理の区分、スコープ外の線引きは、設計書の記述から私が導いた設計判断です。T6・T7 は感情状態 S の精査から、T8 は感情の遷移（仮説）との照合から新設し、検証指標の係数は仮置きです。見直す場合は <code>src/model/scope.ts</code> を編集してください。
        </p>
      </section>

      {/* 6. 因果関係 */}
      <section className="card">
        <div className="sec-head">
          <div className="step">6</div>
          <div>
            <h2>因果関係：制御対象 u → システム要求 T → 最上位目的 R0</h2>
            <p className="lead">
              ノードを選ぶと、関係する側を強調します。太線◎は、u が T の検証指標を直接決める関係。細線○は、T が働きかける感情状態 S を u が駆動する間接の関係です（点線は、潜在状態や、葉の依存を介した間接の関係）。T の値は検証指標（直近12週平均）で、「現状 → 現在の設計」を表し、赤線が検証基準です。
            </p>
          </div>
        </div>
        <div className="causal-layout">
          <div className="scroll-x">
            <svg viewBox={`0 0 1110 ${SVG_H}`} width="100%" style={{ minWidth: 900 }} className="causal">
              <defs>
                <marker id="ca" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto">
                  <path d="M0,0 L10,5 L0,10 z" fill="#4f7fd6" />
                </marker>
                <marker id="cg" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto">
                  <path d="M0,0 L10,5 L0,10 z" fill="#8890a3" />
                </marker>
              </defs>

              <rect x={14} y={30} width={282} height={ROW * controls.length + 4} rx={12} className="region soi" />
              <text x={155} y={52} textAnchor="middle" className="region-title">
                SoI＝制御対象：環境・情報・権限・評価
              </text>
              <rect x={424} y={30} width={322} height={rowY(targetStates.length - 1) + T_H - 24} rx={12} className="region person" />
              <text x={585} y={52} textAnchor="middle" className="region-title">
                システム要求 T：人が置かれる状態（検証対象）
              </text>
              <text x={155} y={30 + ROW * controls.length + 22} textAnchor="middle" className="region-note">
                提供（u）→ 体験される状態（T）
              </text>

              {stateLinks.map((l) => {
                const ui = controls.findIndex((u) => u.id === l.control);
                const ti = targetStates.findIndex((t) => t.id === l.state);
                const x1 = U_X + U_W;
                const x2 = T_X;
                const y1 = cy(ui);
                const y2 = cy(ti);
                const on = isLinkOn(l);
                const mx = (x1 + x2) / 2;
                return (
                  <path
                    key={`${l.control}-${l.state}`}
                    d={`M${x1},${y1} C${mx},${y1} ${mx},${y2} ${x2 - 2},${y2}`}
                    className={`cedge ${l.strength === 2 ? 'strong' : 'weak'} ${sel ? (on ? 'on' : 'dim') : ''} ${l.basis === 'latent' || l.basis === 'leaf' ? 'latent' : ''}`}
                    markerEnd="url(#ca)"
                  >
                    <title>{`${l.control} → ${l.state}（${l.strength === 2 ? '◎' : '○'}）${l.rationale}`}</title>
                  </path>
                );
              })}

              {targetStates.map((t, i) => (
                <path
                  key={`r-${t.id}`}
                  d={`M${T_X + T_W},${cy(i)} C${T_X + T_W + 70},${cy(i)} ${R_X - 70},${rowY(R_I) + U_H / 2} ${R_X - 2},${rowY(R_I) + U_H / 2}`}
                  className={`cedge toR ${sel?.kind === 'T' && sel.id !== t.id ? 'dim' : ''}`}
                  markerEnd="url(#cg)"
                />
              ))}

              <text x={(T_X + T_W + R_X) / 2} y={rowY(R_I) - 18} textAnchor="middle" className="region-note">
                導出
              </text>

              {controls.map((u, i) => (
                <g key={u.id} className={`cnode cu ${nodeOn('u', u.id) ? '' : 'dim'} ${sel?.id === u.id ? 'sel' : ''}`} onClick={() => setSel(sel?.id === u.id ? null : { kind: 'u', id: u.id })}>
                  <rect x={U_X} y={rowY(i)} width={U_W} height={U_H} rx={8} />
                  <text x={U_X + 12} y={rowY(i) + 24} className="cid">
                    {u.id}
                  </text>
                  <text x={U_X + 40} y={rowY(i) + 24} className="cname">
                    {u.name}
                  </text>
                  <text x={U_X + 12} y={rowY(i) + 46} className="csub">
                    {u.nameEn}（実効 {lastOf(result).uEff[u.id].toFixed(2)}）
                  </text>
                </g>
              ))}

              {targetStates.map((t, i) => {
                const v = now[t.id];
                const b = base[t.id];
                const barW = T_W - 24;
                const ok = v >= STATE_THRESHOLD;
                return (
                  <g key={t.id} className={`cnode ct ${ok ? 'ok' : 'ng'} ${nodeOn('T', t.id) ? '' : 'dim'} ${sel?.id === t.id ? 'sel' : ''}`} onClick={() => setSel(sel?.id === t.id ? null : { kind: 'T', id: t.id })}>
                    <rect x={T_X} y={rowY(i) - 6} width={T_W} height={T_H} rx={8} />
                    <text x={T_X + 12} y={rowY(i) + 14} className="cid">
                      {t.id}
                    </text>
                    <text x={T_X + 40} y={rowY(i) + 14} className="cname">
                      {t.name}
                    </text>
                    {/* 名前が長い T（T8 など）と重ならないよう、判定は2行目の右端に置く */}
                    <text x={T_X + T_W - 12} y={rowY(i) + 34} textAnchor="end" className={`csub ${ok ? 'up' : 'down'}`}>
                      {ok ? '検証 ✓' : '検証 ✗'}
                    </text>
                    <text x={T_X + 12} y={rowY(i) + 34} className="csub">
                      現状 {b.toFixed(2)} → 現在の設計 <tspan className={ok ? 'up' : 'down'}>{v.toFixed(2)}</tspan>
                    </text>
                    <rect x={T_X + 12} y={rowY(i) + 42} width={barW} height={5} rx={2.5} className="bar-bg" />
                    <rect x={T_X + 12} y={rowY(i) + 42} width={barW * Math.min(1, v)} height={5} rx={2.5} className="bar-now" />
                    <rect x={T_X + 12 + barW * Math.min(1, b) - 1} y={rowY(i) + 39} width={2} height={11} className="bar-base" />
                    <rect x={T_X + 12 + barW * STATE_THRESHOLD - 1} y={rowY(i) + 36} width={2} height={17} className="bar-thr" />
                  </g>
                );
              })}

              <g className="cnode cr">
                <rect x={R_X} y={rowY(R_I) - 34} width={R_W} height={U_H + 68} rx={10} strokeDasharray="6 4" />
                <text x={R_X + R_W / 2} y={rowY(R_I) - 8} textAnchor="middle" className="cid">
                  R0 最上位目的
                </text>
                <text x={R_X + R_W / 2} y={rowY(R_I) + 16} textAnchor="middle" className="cname">
                  能動行動の持続
                </text>
                <text x={R_X + R_W / 2} y={rowY(R_I) + 38} textAnchor="middle" className="csub">
                  自律的に課題を発見し
                </text>
                <text x={R_X + R_W / 2} y={rowY(R_I) + 54} textAnchor="middle" className="csub">
                  仮説検証を繰り返す
                </text>
                <text x={R_X + R_W / 2} y={rowY(R_I) + 74} textAnchor="middle" className={`csub ${result.summary.checks[0].pass ? 'up' : 'down'}`}>
                  暫定指標：行動率 {result.summary.meanActionLast12.toFixed(2)}（{result.summary.checks[0].pass ? '充足' : '未達'}）
                </text>
              </g>
              {requirements
                .filter((r) => r.kind === 'constraint')
                .map((c, i) => {
                  const chk = result.summary.checks.find((x) => x.id === c.id)!;
                  return (
                    <g key={c.id} className="cnode cc">
                      <rect x={R_X} y={rowY(R_I) + U_H + 50 + i * 54} width={R_W} height={44} rx={8} strokeDasharray="5 3" className={chk.pass ? 'pass' : 'fail'} />
                      <text x={R_X + 10} y={rowY(R_I) + U_H + 69 + i * 54} className="cname small-name">
                        {c.id} {c.name}
                      </text>
                      <text x={R_X + R_W - 10} y={rowY(R_I) + U_H + 69 + i * 54} textAnchor="end" className="csub prov-tag">
                        暫定
                      </text>
                      <text x={R_X + 10} y={rowY(R_I) + U_H + 85 + i * 54} className="csub">
                        {chk.value}
                      </text>
                    </g>
                  );
                })}
            </svg>
          </div>

          <aside className="causal-panel">
            {selState && (
              <>
                <h3>
                  <span className="sid">{selState.id}</span>
                  {selState.name}
                </h3>
                <p>{selState.statement}</p>
                <dl>
                  <dt>なぜ必要か</dt>
                  <dd>{selState.why}</dd>
                  <dt>検証指標（環境側。S は含まない）</dt>
                  <dd>
                    <code>{selState.indicator}</code>
                  </dd>
                  <dt>この要求に関わる制御対象（◎直接／○間接）</dt>
                  <dd>
                    <ul className="plain">
                      {stateLinks
                        .filter((l) => l.state === selState.id)
                        .map((l) => (
                          <li key={l.control}>
                            <b>
                              {l.control} {l.strength === 2 ? '◎' : '○'}
                            </b>{' '}
                            {controls.find((u) => u.id === l.control)?.name}
                            <small>{l.rationale}</small>
                          </li>
                        ))}
                    </ul>
                  </dd>
                  <dt>この要求を損なう要因（負の干渉）</dt>
                  <dd>
                    {disturbances.filter((d) => d.states.includes(selState.id)).length === 0 ? (
                      <small className="muted">—</small>
                    ) : (
                      <ul className="plain">
                        {disturbances
                          .filter((d) => d.states.includes(selState.id))
                          .map((d) => (
                            <li key={d.id} className="neg">
                              <b>{d.label}</b>
                              <span className="ref">{d.ref}</span>
                              <small>{d.mechanism}</small>
                            </li>
                          ))}
                      </ul>
                    )}
                  </dd>
                </dl>
              </>
            )}
            {selControl && (
              <>
                <h3>
                  <span className="sid u">{selControl.id}</span>
                  {selControl.name}
                </h3>
                <p>{selControl.description}</p>
                <dl>
                  <dt>関わるシステム要求（◎直接／○間接）</dt>
                  <dd>
                    <ul className="plain">
                      {stateLinks
                        .filter((l) => l.control === selControl.id)
                        .map((l) => (
                          <li key={l.state}>
                            <b>
                              {l.state} {l.strength === 2 ? '◎' : '○'}
                            </b>{' '}
                            {targetStates.find((t) => t.id === l.state)?.name}
                            <small>{l.rationale}</small>
                          </li>
                        ))}
                    </ul>
                  </dd>
                  <dt>設計ミスによる失敗モード</dt>
                  <dd>{selControl.failureMode}</dd>
                </dl>
              </>
            )}
            {!sel && <p className="muted">ノードを選択すると、因果の詳細を表示します。</p>}
          </aside>
        </div>

        <h3 className="mt">システム要求を損なう要因（負の干渉）と、対応する制約・インターフェース</h3>
        <div className="scroll-x">
          <table className="states dist">
            <thead>
              <tr>
                <th>要因</th>
                <th>損なわれる要求</th>
                <th>対応する制約／IF</th>
                <th>仕組み</th>
              </tr>
            </thead>
            <tbody>
              {disturbances.map((d) => (
                <tr key={d.id} className={sel?.kind === 'T' && d.states.includes(sel.id as StateId) ? 'active' : ''}>
                  <th>{d.label}</th>
                  <td className="nowrap">
                    {d.states.map((s) => (
                      <span key={s} className="chip neg">
                        {s}
                      </span>
                    ))}
                  </td>
                  <td>
                    <span className="ref">{d.ref}</span>
                  </td>
                  <td>{d.mechanism}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      {/* 7. 検証と妥当性確認 */}
      <section className="card">
        <div className="sec-head">
          <div className="step">7</div>
          <div>
            <h2>検証と妥当性確認：T を満たせば R0 が満たされるか（設計仮説の確かめ）</h2>
            <p className="lead">
              「T を整えれば S が起き、R0 が満たされる」は要求ではなく仮説。T の検証結果（✓/✗）と、R0 の妥当性確認の結果を並べ、仮説と整合しているかを判定する。T を満たしたのに R0 に届かなければ、T の選び方が不十分だったと判断する。
            </p>
          </div>
        </div>
        <div className="scroll-x">
          <table className="states vv">
            <thead>
              <tr>
                <th>シナリオ</th>
                {targetStates.map((t) => (
                  <th key={t.id} title={t.name}>
                    {t.id}
                  </th>
                ))}
                <th>検証（T 充足）</th>
                <th>妥当性確認（R0）</th>
                <th>仮説との整合</th>
              </tr>
            </thead>
            <tbody>
              {scenarioRuns.map(({ sc, r }) => {
                const tPass = r.summary.stateChecks.filter((c) => c.pass).length;
                const r0 = r.summary.checks[0].pass;
                const v = vvJudge(r);
                return (
                  <tr key={sc.id}>
                    <th>{sc.name}</th>
                    {r.summary.stateChecks.map((c) => (
                      <td key={c.id} className={c.pass ? 'ok-text' : 'ng-text'} title={`${c.name}：${c.value}`}>
                        {c.pass ? '✓' : '✗'}
                        <small>{r.summary.stateIndicators[c.id as StateId].toFixed(2)}</small>
                      </td>
                    ))}
                    <td className="nowrap">
                      {tPass} / {r.summary.stateChecks.length}
                    </td>
                    <td className={r0 ? 'ok-text' : 'ng-text'}>
                      {r0 ? '充足' : '未達'}
                      <small>行動率 {r.summary.meanActionLast12.toFixed(2)}</small>
                    </td>
                    <td className={`verdict v-${v.cls}`}>{v.text}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <div className="out-scope">
          <b>この表の読み方と限界</b>
          <ul>
            <li>
              {vvProblems.length === 0
                ? 'シミュレーションの中では、T を満たすシナリオだけが R0 も満たしており、仮説と整合しています。'
                : `仮説と整合しないシナリオがあります：${vvProblems.map(({ sc }) => sc.name).join('、')}。T の追加・見直しが必要です。`}
            </li>
            <li>
              ただし、これはモデルの前提（u → S → 行動の結合係数や、検証基準 {STATE_THRESHOLD}）を私が置いた結果です。モデルが自分の前提どおりに動いただけで、現実の組織で仮説が当たることの証明にはなりません。
            </li>
            <li>本当の妥当性確認は、パルスサーベイや業務ログで T の指標を測り、S（感情状態）と行動の変化が実際に起きたかを確かめることです。その手法は設計が難しいため保留中（OI-1）で、ここでの R0 は暫定指標です。反証が出たら、T の追加・見直しをここに記録します。</li>
          </ul>
        </div>
      </section>
    </div>
  );
}
