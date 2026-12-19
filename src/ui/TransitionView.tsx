import { useMemo, useState } from 'react';
import { analyze } from '../analysis';
import { backflowsOfExit, hypothesesOf, stageLinkLabel } from '../analysis/stateTransitions';
import { stepIds, transitionsThrough } from '../analysis/transitions';
import { STATE_TRANSITION_STATUS_NOTE } from '../model/stateTransitions';
import { TRANSITION_STATUS_NOTE, type TransitionId } from '../model/transitions';
import { ElChip } from './ElementChip';
import { HypothesisChain, HypothesisDetail, StateTransitionCard } from './StateTransitionParts';
import { HypothesisBadge, TransitionPath, TransitionRelations } from './TransitionPath';

/** 感情の遷移（仮説）：6つの群ごとに、遷移を道筋で並べる。ID を押すと「辿る」で開く */
export function TransitionView({ onOpen }: { onOpen: (id: string) => void }) {
  const { m, g } = useMemo(() => analyze(), []);

  // 道筋に出てくる S とループ図の節（表の行）
  const through = useMemo(() => {
    const ids = new Set(m.transitions.flatMap((t) => t.path.flatMap(stepIds)));
    // ループ図にも S の節があるので、重ねない
    const order = [...new Set([...m.scenes.map((s) => s.id as string), ...m.loopNodes.map((n) => n.id)])];
    return order.filter((id) => ids.has(id)).map((id) => ({ id, ...transitionsThrough(m.transitions, id) }));
  }, [m]);

  const chips = (ids: string[]) => ids.map((id) => <ElChip key={id} g={g} id={id} onOpen={onOpen} />);

  // 状態の遷移：仮説を見る感情の遷移（仮説を持つ TP だけ選べる）
  const [selTp, setSelTp] = useState<TransitionId>('TP-HO1');
  const withHyp = m.transitions.filter((t) => hypothesesOf(m.transitionHypotheses, t.id).length > 0);
  const showHyp = (id: TransitionId) => {
    setSelTp(id);
    document.getElementById('tt-hyp')?.scrollIntoView({ block: 'start' });
  };
  const selHyps = hypothesesOf(m.transitionHypotheses, selTp);

  return (
    <div className="transitions-view">
      <section className="card tp-intro">
        <div className="x-title">
          <h2>感情の遷移</h2>
          <HypothesisBadge />
        </div>
        <p className="lead muted">
          感情状態 S は人の内側の状態で、外から直接は操作できない。ここに並べるのは「どの S から、どの順で、どの S へ移るか」の仮説です。いまのモデルにある因果ループ（R1〜R5・B1〜B4）は、どれも1つの S が能動行動 A を強めて A
          に戻る輪で、S から S への遷移は持っていません。シミュレーションの点火→持続のハンドオーバーも、行動の総量が S7・S8・S10 を育てる式で、どの S から来たかは区別しません。
        </p>
        <p className="tp-status small">
          <b>暫定：</b>
          {TRANSITION_STATUS_NOTE} この遷移を要求 T と照らし合わせ、足りなかった輪の戻り道を T8、自分で決める範囲が広がる条件を葉 T2.3.4、申告・引き渡した課題の行方が本人に返る条件を葉 T4.2.5 として足し、危機感 S2 は T1 の上限管理つきのリンクに直した。データは <code>src/model/transitions.ts</code>。どの状態 T の遷移がそれぞれを成り立たせるかの仮説は、下の
          <a href="#tt-section">状態の遷移</a>（<code>src/model/stateTransitions.ts</code>）。
        </p>
        <div className="tp-legend small">
          <span className="muted">道筋の読み方：</span>
          <span className="tp-step scene">
            <span className="xchip ly-S">S1</span>
          </span>
          感情状態 S
          <span className="tp-step node">
            <span className="xchip ly-CLD">fail</span>
            <span className="tp-node-name">失敗</span>
          </span>
          ループ図の既存の節
          <span className="tp-step outcome">重圧</span>
          結果のラベル（モデルに節が無い）
          <span className="tp-tag release">降ろす</span>
          <span className="tp-tag lose">失う</span>
          <span className="tp-tag cross">人をまたぐ</span>
        </div>
        <div className="tp-legend small">
          <span className="muted">S：</span>
          {m.scenes.map((s) => (
            <span key={s.id} className="tp-s-legend">
              <ElChip g={g} id={s.id} onOpen={onOpen} />
              {s.name}
            </span>
          ))}
        </div>
        <div className="tp-toc">
          {m.transitionGroups.map((gr) => (
            <a key={gr.id} href={`#tp-${gr.id}`} className={`tp-toc-item tg-${gr.id}`}>
              <b>{gr.name}</b>
              <span>{gr.summary}</span>
              <small>{m.transitions.filter((t) => t.group === gr.id).length} 件</small>
            </a>
          ))}
        </div>
        <div className="tp-toc tt-toc">
          <a href="#tt-section" className="tp-toc-item tt-toc-item">
            <b>状態の遷移（仮説）</b>
            <span>感情の遷移を成り立たせる、状態 T の遷移。TP ごとの仮説と、TT-1〜TT-{m.stateTransitions.length}</span>
            <small>
              {m.stateTransitions.length} 件・仮説 {m.transitionHypotheses.length}
            </small>
          </a>
        </div>
      </section>

      {m.transitionGroups.map((gr) => {
        const members = m.transitions.filter((t) => t.group === gr.id);
        return (
          <section key={gr.id} id={`tp-${gr.id}`} className={`card tp-group tg-${gr.id}`}>
            <div className="tp-group-head">
              <ElChip g={g} id={gr.code} onOpen={onOpen} />
              <h3>{gr.name}</h3>
              <span className="tp-summary">{gr.summary}</span>
              <span className="muted small">{members.length} 件</span>
            </div>
            <p className="tp-group-desc">{gr.description}</p>
            {gr.relations && <TransitionRelations g={g} relations={gr.relations} onOpen={onOpen} />}
            <ul className="tp-list">
              {members.map((t) => (
                <li key={t.id} className="tp-item">
                  <div className="tp-item-head">
                    <ElChip g={g} id={t.id} onOpen={onOpen} />
                    <b>{t.name}</b>
                    <HypothesisBadge />
                  </div>
                  <div className="tp-item-path">
                    <TransitionPath g={g} t={t} onOpen={onOpen} />
                  </div>
                  <p className="tp-what">{t.what}</p>
                  {hypothesesOf(m.transitionHypotheses, t.id).length > 0 && (
                    <div className="tt-inline">
                      <span className="muted small">状態の遷移の仮説</span>
                      {hypothesesOf(m.transitionHypotheses, t.id).map((h, i) => (
                        <HypothesisChain key={i} g={g} m={m} h={h} onOpen={onOpen} />
                      ))}
                      <button className="link-btn small" onClick={() => showHyp(t.id)}>
                        段まで開く ↓
                      </button>
                    </div>
                  )}
                  {backflowsOfExit(m.stateTransitions, t.id).length > 0 && (
                    <div className="tt-inline">
                      <span className="muted small">崩れると起きる（状態の遷移）</span>
                      {backflowsOfExit(m.stateTransitions, t.id).map(({ tt, backflow }) => (
                        <span key={`${tt.id}-${backflow.variant ?? ''}`} className="tt-step">
                          <ElChip g={g} id={tt.id} onOpen={onOpen} />
                          <span className="muted small">崩れる：</span>
                          {chips(backflow.breaks)}
                        </span>
                      ))}
                    </div>
                  )}
                  {t.relations.length > 0 ? (
                    <TransitionRelations g={g} relations={t.relations} onOpen={onOpen} />
                  ) : (
                    <p className="muted small tp-none">既存要素との関係：なし（いまのモデルに、この遷移にあたる記述が無い）</p>
                  )}
                </li>
              ))}
            </ul>
          </section>
        );
      })}

      <section className="card">
        <h3>S・節ごとの出入り</h3>
        <p className="muted small">
          道筋に出てくる S とループ図の節について、そこから出ていく遷移（道筋の最後以外にある）と、入ってくる遷移（道筋の最初以外にある）。途中の歩は両方に入る。ID を押すと「辿る」で開く。
        </p>
        <div className="scroll-x">
          <table className="st-table tp-through">
            <thead>
              <tr>
                <th>S・節</th>
                <th>出ていく</th>
                <th>入ってくる</th>
                <th>降ろす・失う</th>
              </tr>
            </thead>
            <tbody>
              {through.map((r) => (
                <tr key={r.id}>
                  <th>
                    <ElChip g={g} id={r.id} onOpen={onOpen} withName />
                  </th>
                  <td className="ids">
                    {r.outgoing.length > 0 && <b>{r.outgoing.length}</b>} {chips(r.outgoing.map((t) => t.id))}
                  </td>
                  <td className="ids">
                    {r.incoming.length > 0 && <b>{r.incoming.length}</b>} {chips(r.incoming.map((t) => t.id))}
                  </td>
                  <td className="ids">
                    {r.released.length > 0 && <span className="muted">降ろす </span>}
                    {chips(r.released.map((t) => t.id))}
                    {r.lost.length > 0 && <span className="muted"> 失う </span>}
                    {chips(r.lost.map((t) => t.id))}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section id="tt-section" className="card tp-intro tt-intro">
        <div className="x-title">
          <h2>状態の遷移</h2>
          <HypothesisBadge />
        </div>
        <p className="lead muted">
          感情の遷移ごとに、どの状態 T の遷移がそれを成り立たせるかの仮説です。感情状態 S は外から操作せず、環境の側の状態 T（成立条件と葉）を設計します。状態の遷移の基本形は「出発の S を支える T → 通り道の T（S を直接起こさない T2・T7・T8）→ 行き先の S を支える
          T」。1つの感情の遷移に複数の仮説（a・b・c）があってよく、1つの状態の遷移が複数の感情の遷移を支えてよい。逆流 TP-EX は仮説に入れず、各状態の遷移の「崩れると起きる逆流」から引きます。
        </p>
        <p className="tp-status small">
          <b>暫定：</b>
          {STATE_TRANSITION_STATUS_NOTE} 段と段のつながりの区別は、葉の依存（dependsOn）から求めている。データは <code>src/model/stateTransitions.ts</code>。
        </p>
        <div className="tt-kinds">
          {m.stateTransitionKinds.map((k) => (
            <div key={k.id} className={`tt-kind-card tk-${k.id}`}>
              <b>
                <span className={`tt-kind tk-${k.id}`}>{k.name}</span> {k.summary}
              </b>
              <span className="small">{k.description}</span>
              <small className="muted">{m.stateTransitions.filter((x) => x.kind === k.id).length} 件</small>
            </div>
          ))}
        </div>
        <div className="tp-legend small">
          <span className="muted">段の読み方：</span>
          <span className="tt-stage legend">
            <small className="tt-stage-no">段</small>同時に成り立つ葉
          </span>
          <span className="tt-stage any legend">
            <small className="tt-stage-no">段（いずれか）</small>どれか1つ
          </span>
          {(['dependsOn', 'action', 'order'] as const).map((k) => (
            <span key={k} className={`tt-link lk-${k}`}>
              <i>→</i>
              <small>{stageLinkLabel[k]}</small>
            </span>
          ))}
          <span className="tt-stage replaced legend">変種で置き換えた段</span>
        </div>
        <div className="tt-sustained small">
          <span className="muted">成り立ち続けるべき状態：</span>
          {m.sustainedStates.map((x) => (
            <span key={x.state} className="tt-sustained-item" title={x.note}>
              <ElChip g={g} id={x.state} onOpen={onOpen} withName />
              <span className="muted">
                崩れると：
                {[...new Set(m.stateTransitions.flatMap((tt) => tt.backflows.filter((b) => b.breaks.some((l) => l === x.state || l.startsWith(`${x.state}.`))).map((b) => b.exit)))]
                  .sort((a, b) => a.localeCompare(b, 'ja', { numeric: true }))
                  .join('・')}
              </span>
            </span>
          ))}
        </div>
      </section>

      <section id="tt-hyp" className="card tt-hyp-card">
        <h3>感情の遷移ごとの仮説</h3>
        <p className="muted small">感情の遷移を選ぶと、その仮説（a・b・c）の状態の遷移の並びが、段まで開いて見える。ID を押すと「辿る」で開く。</p>
        <div className="tt-picker">
          {m.transitionGroups
            .filter((gr) => withHyp.some((t) => t.group === gr.id))
            .map((gr) => (
              <div key={gr.id} className={`tt-picker-group tg-${gr.id}`}>
                <small className="muted">{gr.name}</small>
                {withHyp
                  .filter((t) => t.group === gr.id)
                  .map((t) => (
                    <button key={t.id} className={`tt-pick-btn ${t.id === selTp ? 'sel' : ''}`} onClick={() => setSelTp(t.id)} title={t.name}>
                      {t.id}
                      <small>{hypothesesOf(m.transitionHypotheses, t.id).length > 1 ? ` ${hypothesesOf(m.transitionHypotheses, t.id).length}` : ''}</small>
                    </button>
                  ))}
              </div>
            ))}
        </div>
        {(() => {
          const t = m.transitions.find((x) => x.id === selTp)!;
          return (
            <div className="tt-selected">
              <div className="tp-item-head">
                <ElChip g={g} id={t.id} onOpen={onOpen} />
                <b>{t.name}</b>
                <HypothesisBadge />
              </div>
              <div className="tp-item-path">
                <TransitionPath g={g} t={t} onOpen={onOpen} />
              </div>
              <p className="tp-what">{t.what}</p>
              {selHyps.map((h, i) => (
                <HypothesisDetail key={i} g={g} m={m} h={h} onOpen={onOpen} />
              ))}
            </div>
          );
        })()}
      </section>

      <section id="tt-list" className="card tt-list-card">
        <h3>状態の遷移 TT-1〜TT-{m.stateTransitions.length}</h3>
        <p className="muted small">
          段は点線の枠で、同じ段の葉は同時に成り立つ。葉が依存している葉（dependsOn）が同じ状態の遷移にあるなら、それは前の段か同じ段にある。段と段のあいだに、つながりの区別（葉の依存と重なる・本人の行動を挟む・新しい順序）を出す。「外の前提」は、葉の依存のうち、その状態の遷移の段に出てこないもの。
        </p>
        {m.stateTransitionKinds.map((k) => (
          <div key={k.id} className="tt-kind-group">
            <h4>
              <span className={`tt-kind tk-${k.id}`}>{k.name}</span> {k.summary}
            </h4>
            <div className="tt-cards">
              {m.stateTransitions
                .filter((x) => x.kind === k.id)
                .map((tt) => (
                  <StateTransitionCard key={tt.id} g={g} m={m} tt={tt} onOpen={onOpen} />
                ))}
            </div>
          </div>
        ))}
      </section>
    </div>
  );
}
