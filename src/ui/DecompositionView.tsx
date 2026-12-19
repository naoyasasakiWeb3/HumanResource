import { useState } from 'react';
import {
  decompFailures,
  decompNodes,
  dependentsOf,
  failureOf,
  groupsOf,
  leavesOfGroup,
  leavesOfState,
  nodeOf,
  parentIdOf,
  sharedGroupOf,
  sharedGroups,
  stateOfNode,
  type DecompNode,
} from '../model/decomposition';
import { targetStates } from '../model/scope';
import type { StateId } from '../model/types';

const stateName = (id: StateId) => targetStates.find((t) => t.id === id)!.name;
const leafCount = (s: StateId) => leavesOfState(s).length;

function LeafTags({ n, onJump }: { n: DecompNode; onJump: (id: string) => void }) {
  const sg = sharedGroupOf(n.id);
  const dependents = dependentsOf(n.id);
  return (
    <span className="leaf-tags">
      {n.dependsOn?.map((d) => (
        <button key={d} className="chip dep-chip" onClick={() => onJump(d)} title={`依存：${nodeOf(d)?.name}`}>
          → {d}
        </button>
      ))}
      {dependents.map((d) => (
        <button key={d.id} className="chip depd-chip" onClick={() => onJump(d.id)} title={`被依存：${d.name}`}>
          ← {d.id}
        </button>
      ))}
      {sg && (
        <span className="chip share-chip" title={sg.name}>
          共有 {sg.id}
        </span>
      )}
      {n.constraints?.map((c) => (
        <span key={c} className="chip c" title="制約（暫定）">
          {c}
        </span>
      ))}
    </span>
  );
}

function LeafDetail({ id, onJump }: { id: string | null; onJump: (id: string) => void }) {
  if (!id) return <aside className="causal-panel">葉を選ぶと、依存・共有・失敗モードを表示します。</aside>;
  const n = nodeOf(id)!;
  const parent = nodeOf(parentIdOf(id))!;
  const sg = sharedGroupOf(id);
  const dependents = dependentsOf(id);
  return (
    <aside className="causal-panel">
      <h3>
        <span className="sid">{n.id}</span>
        {n.name}
      </h3>
      <p className="muted small">
        {stateOfNode(id)} {stateName(stateOfNode(id))} ＞ {parent.id} {parent.name}（軸：{parent.axis}）
      </p>
      <dl>
        {(n.dependsOn?.length ?? 0) > 0 && (
          <>
            <dt>依存先（この葉が満たされるために必要）</dt>
            <dd>
              <ul className="plain">
                {n.dependsOn!.map((d) => (
                  <li key={d}>
                    <button className="chip dep-chip" onClick={() => onJump(d)}>
                      {d}
                    </button>
                    <small>{nodeOf(d)!.name}</small>
                  </li>
                ))}
              </ul>
            </dd>
          </>
        )}
        {dependents.length > 0 && (
          <>
            <dt>この葉に依存している葉</dt>
            <dd>
              <ul className="plain">
                {dependents.map((d) => (
                  <li key={d.id}>
                    <button className="chip depd-chip" onClick={() => onJump(d.id)}>
                      {d.id}
                    </button>
                    <small>{d.name}</small>
                  </li>
                ))}
              </ul>
            </dd>
          </>
        )}
        {sg && (
          <>
            <dt>共有条件：{sg.id} {sg.name}</dt>
            <dd>
              <ul className="plain">
                {sg.leaves.map((lf) => (
                  <li key={lf} className={lf === id ? 'guard' : ''}>
                    <button className="chip share-chip" onClick={() => onJump(lf)}>
                      {lf}
                    </button>
                    <small>{nodeOf(lf)!.name}</small>
                  </li>
                ))}
              </ul>
              <small className="muted">同じ条件を、別の T の側から述べたもの。共通のアプローチ・手段・コンテキストで満たせる候補。</small>
            </dd>
          </>
        )}
        <dt>この葉が満たされないと起きる、既知の失敗モード</dt>
        <dd>
          <ul className="plain">
            {(n.failures ?? []).map((f) => {
              const fm = failureOf(f)!;
              return (
                <li key={f} className={fm.origin === 'derived' ? 'derived' : ''}>
                  <b>
                    {fm.id} {fm.label}
                  </b>
                  <small>
                    出典：{fm.source}（{fm.origin === 'prior' ? '既存モデルにあったもの' : '分解の中で書き起こしたもの'}）
                  </small>
                </li>
              );
            })}
          </ul>
        </dd>
        {(n.constraints?.length ?? 0) > 0 && (
          <>
            <dt>関連する制約（暫定）</dt>
            <dd>{n.constraints!.join('・')}</dd>
          </>
        )}
      </dl>
      <p className="muted small">
        次の段階で、この葉に、アプローチ・達成手段・必要なコンテキストを紐づける。
      </p>
    </aside>
  );
}

export function DecompositionView() {
  const [state, setState] = useState<StateId>('T1');
  const [sel, setSel] = useState<string | null>(null);

  const jump = (id: string) => {
    setState(stateOfNode(id));
    setSel(id);
  };

  const leaves = decompNodes.filter((n) => n.level === 3);
  const deps = leaves.flatMap((n) => (n.dependsOn ?? []).map((d) => ({ from: n, to: nodeOf(d)! })));
  const sharedLeafCount = sharedGroups.reduce((a, s) => a + s.leaves.length, 0);
  const t = targetStates.find((x) => x.id === state)!;
  const priorOf = (n: DecompNode) => (n.failures ?? []).some((f) => failureOf(f)?.origin === 'prior');
  const leavesWithPrior = leaves.filter(priorOf).length;

  return (
    <div className="decomp-view">
      <section className="card">
        <h2>システム要求の分解：T → 成立条件 → 具体要求（3階層）</h2>
        <p className="lead">
          システム要求 T を、3つの階層に細分化する。具体的なアプローチ・達成手段・登場すべきコンテキストは、この分解の末端（葉）から導く。
        </p>
        <div className="levels">
          <div className="lv">
            <b>第1階層</b>
            <span>システム要求 T</span>
            <small>人が置かれる状態（{targetStates.length}件）</small>
          </div>
          <i>→</i>
          <div className="lv">
            <b>第2階層</b>
            <span>成立条件</span>
            <small>T が成立するために、同時に満たされるべき条件。T の要求文の語句から導く（{decompNodes.filter((n) => n.level === 2).length}件）</small>
          </div>
          <i>→</i>
          <div className="lv">
            <b>第3階層</b>
            <span>具体要求（葉）</span>
            <small>手段で満たせるかを判断できる粒度。要求文は「〜な状態が成立していること」の形（{leaves.length}件）</small>
          </div>
          <i>⇢</i>
          <div className="lv next">
            <b>次の段階</b>
            <span>アプローチ・手段・コンテキスト</span>
            <small>葉ごとに紐づける（未着手）</small>
          </div>
        </div>
        <p className="muted small">
          各成立条件には「どの軸で葉に分けたか」を示す。確認は、(1) 葉がすべて満たされれば、その上の条件が満たされるか（十分性）、(2) 既知の失敗モードが、いずれかの葉の不成立として説明できるか（必要性）。
        </p>
      </section>

      <section className="card">
        <div className="t-picker">
          {targetStates.map((x) => (
            <button key={x.id} className={state === x.id ? 'active' : ''} onClick={() => { setState(x.id); setSel(null); }}>
              <b>{x.id}</b> {x.name}
              <small>
                条件 {groupsOf(x.id).length}・葉 {leafCount(x.id)}
              </small>
            </button>
          ))}
        </div>

        <div className="t-head">
          <h3>
            <span className="sid">{t.id}</span>
            {t.name}
          </h3>
          <p>{t.statement}</p>
        </div>

        <div className="causal-layout">
          <div className="tree">
            {groupsOf(state).map((gr) => (
              <div key={gr.id} className="l2-block">
                <div className="l2-head">
                  <span className="sid l2">{gr.id}</span>
                  <b>{gr.name}</b>
                  <span className="axis">軸：{gr.axis}</span>
                </div>
                <ul className="leaves">
                  {leavesOfGroup(gr.id).map((n) => (
                    <li
                      key={n.id}
                      className={`leaf ${sel === n.id ? 'sel' : ''} ${priorOf(n) ? '' : 'weak'}`}
                      onClick={() => setSel(sel === n.id ? null : n.id)}
                    >
                      <span className="lid">{n.id}</span>
                      <span className="lname">{n.name}</span>
                      <LeafTags n={n} onJump={jump} />
                    </li>
                  ))}
                </ul>
              </div>
            ))}
            <div className="legend-row small">
              <span>
                <i className="chip dep-chip">→ 依存</i> 別の T の葉に依存
              </span>
              <span>
                <i className="chip depd-chip">← 被依存</i> 他の葉から依存されている
              </span>
              <span>
                <i className="chip share-chip">共有</i> 別の T と同じ条件
              </span>
              <span>
                <i className="chip c">C</i> 関連する制約（暫定）
              </span>
              <span>
                <i className="leaf-weak-sample" /> 左の細線：既存モデルの失敗モードでは裏づけられていない葉
              </span>
            </div>
          </div>
          <LeafDetail id={sel} onJump={jump} />
        </div>
      </section>

      <section className="card">
        <div className="sec-head">
          <div className="step">1</div>
          <div>
            <h2>T をまたぐ依存と、共有されている条件</h2>
            <p className="lead">
              分解すると、T は独立ではないことが、葉のレベルで見える。依存は、ある葉が別の T の葉に頼る関係。共有は、同じ環境条件を、別の T の側から述べているもの。共有された条件は、共通のアプローチで満たせる候補になる。
            </p>
          </div>
        </div>
        <div className="two-col">
          <div>
            <h3>T をまたぐ依存（{deps.length}本）</h3>
            <table className="states">
              <thead>
                <tr>
                  <th>この葉は</th>
                  <th>この葉に依存する</th>
                </tr>
              </thead>
              <tbody>
                {deps.map((d) => (
                  <tr key={`${d.from.id}-${d.to.id}`}>
                    <td>
                      <button className="chip dep-chip" onClick={() => jump(d.from.id)}>
                        {d.from.id}
                      </button>
                      <small className="why">{d.from.name}</small>
                    </td>
                    <td>
                      <button className="chip depd-chip" onClick={() => jump(d.to.id)}>
                        {d.to.id}
                      </button>
                      <small className="why">{d.to.name}</small>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="muted small">
              依存される側：
              {targetStates
                .map((x) => ({ id: x.id, n: deps.filter((d) => stateOfNode(d.to.id) === x.id).length }))
                .filter((x) => x.n > 0)
                .map((x) => `${x.id}（${x.n}本）`)
                .join('、')}
              。依存される T は、先に整える必要がある土台になる。
            </p>
          </div>
          <div>
            <h3>共有されている条件（{sharedGroups.length}件）</h3>
            <table className="states">
              <thead>
                <tr>
                  <th>共有条件</th>
                  <th>該当する葉</th>
                </tr>
              </thead>
              <tbody>
                {sharedGroups.map((s) => (
                  <tr key={s.id}>
                    <td>
                      <span className="chip share-chip">{s.id}</span>
                      {s.name}
                    </td>
                    <td className="nowrap">
                      {s.leaves.map((lf) => (
                        <button key={lf} className="chip share-chip" onClick={() => jump(lf)} title={nodeOf(lf)!.name}>
                          {lf}
                        </button>
                      ))}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="muted small">
              {leaves.length} 件の葉のうち {sharedLeafCount} 件が、{sharedGroups.length} 件の共有条件にまとまる。独立した条件は、実質 {leaves.length - sharedLeafCount + sharedGroups.length} 件。
            </p>
          </div>
        </div>
      </section>

      <section className="card">
        <div className="sec-head">
          <div className="step">2</div>
          <div>
            <h2>必要性の確認：失敗モードと葉の対応</h2>
            <p className="lead">
              すべての失敗モード（{decompFailures.length}件）が、いずれかの葉の不成立として説明できる。ただし、裏づけの強さには差がある。
            </p>
          </div>
        </div>
        <div className="vv-box">
          <div>
            <b>既存モデルにあった失敗モード（prior）</b>
            <span>
              IF・D・C・シナリオ・コンテキスト項目など、分解より前から存在したもの。{decompFailures.filter((f) => f.origin === 'prior').length} 件。これに裏づけられた葉は {leavesWithPrior} / {leaves.length} 件。
            </span>
          </div>
          <div>
            <b>分解の中で書き起こした失敗モード（derived）</b>
            <span>
              葉に対応させて書き起こしたもの。{decompFailures.filter((f) => f.origin === 'derived').length} 件。必要性の裏づけとしては弱く、実際の組織の事例で確かめる必要がある。
            </span>
          </div>
        </div>
        {targetStates.map((x) => {
          const fs = decompFailures.filter((f) => f.state === x.id);
          const ls = leavesOfState(x.id);
          const lp = ls.filter(priorOf).length;
          return (
            <details key={x.id} className="fail-details">
              <summary>
                <span className="sid">{x.id}</span>
                {x.name}
                <small>
                  失敗モード {fs.length}（既存 {fs.filter((f) => f.origin === 'prior').length}）／ 既存で裏づけられた葉 {lp} / {ls.length}
                </small>
              </summary>
              <table className="states">
                <thead>
                  <tr>
                    <th>失敗モード</th>
                    <th>出典</th>
                    <th>区分</th>
                    <th>対応する葉</th>
                  </tr>
                </thead>
                <tbody>
                  {fs.map((f) => (
                    <tr key={f.id}>
                      <td>
                        <span className="sid">{f.id}</span>
                        {f.label}
                      </td>
                      <td className="muted">{f.source}</td>
                      <td className="nowrap">
                        <span className={`origin ${f.origin}`}>{f.origin === 'prior' ? '既存' : '書き起こし'}</span>
                      </td>
                      <td className="nowrap">
                        {leaves
                          .filter((n) => n.failures?.includes(f.id))
                          .map((n) => (
                            <button key={n.id} className="chip" onClick={() => jump(n.id)} title={n.name}>
                              {n.id}
                            </button>
                          ))}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </details>
          );
        })}
      </section>

      <section className="card">
        <div className="sec-head">
          <div className="step">3</div>
          <div>
            <h2>この分解の限界と、次の段階</h2>
          </div>
        </div>
        <ul className="insights">
          <li>
            <b>分解は設計判断を含む。</b>第2階層は、T の要求文の語句に沿って私が分けたもの。葉は、手段で満たせる粒度を意識して書いたが、粒度のそろい方（T1 は20、T2 は14）にはばらつきがある。実際の組織の事例に当てはめて、見直す。
          </li>
          <li>
            <b>葉は「状態」であり、手段ではない。</b>各葉は、満たす手段を複数持ちうる。次の段階で、葉ごとに、アプローチ（方針）と達成手段（具体策）を決め、それが前提とするコンテキストを導く。
          </li>
          <li>
            <b>これまでのコンテキストは、暫定扱いにする。</b>先に周囲から洗い出した版。葉から導いたコンテキストと突き合わせて、どの葉からも要求されないオブジェクトは削除候補、必要なのに載っていないものは追加候補にする（論点 OI-4）。
          </li>
          <li>
            <b>T1 の検証指標は、T1 の一部しか見ていない可能性が高い。</b>現在の指標は u1（情報の到達度）だけで、これは T1.2（届く）と T1.3（気づける）の一部にあたる。T1.1（捉える）・T1.4（自分ごと）・T1.5（見え続ける）は、別の変数（課題オーナー・課題の入口など）にまたがる。モデル側の見直しの候補。
          </li>
        </ul>
      </section>
    </div>
  );
}
