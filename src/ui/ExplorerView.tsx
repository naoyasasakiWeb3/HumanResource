import { useEffect, useMemo, useState } from 'react';
import { analyze } from '../analysis';
import {
  type Bucket,
  elementKindLabel,
  groupByLayer,
  LAYERS,
  layerName,
  type LayerId,
  type ModelElement,
  type ModelGraph,
  neighborsOf,
  type Relation,
  relKindInfo,
  searchElements,
  transitive,
} from '../analysis/graph';
import type { ModelInput } from '../analysis/model';
import { categoryLabel } from '../analysis/rules';
import {
  backflowsBreaking,
  backflowsOfExit,
  hypothesesOf,
  hypothesesUsing,
  stageSequences,
  stateTransitionsContaining,
  statePath,
  variantSpan,
} from '../analysis/stateTransitions';
import { transitionsThrough } from '../analysis/transitions';
import type { StateTransition } from '../model/stateTransitions';
import type { EmotionTransition } from '../model/transitions';
import { ElChip, MarkBadges } from './ElementChip';
import { backNav, currentOf, type ExploreNav, forwardNav, pushNav } from './exploreNav';
import { HypothesisChain, HypothesisDetail, KindBadge, StageRow, StateTransitionBody } from './StateTransitionParts';
import { TransitionPath, TransitionRelations } from './TransitionPath';

interface Row {
  element: ModelElement;
  bucket: Bucket;
  rels: { relation: Relation; outgoing: boolean }[];
}

const BUCKETS: { id: Bucket; title: string; desc: string }[] = [
  { id: 'up', title: '上流（目的の側）', desc: 'この要素が満たす・実現する・導出される先' },
  { id: 'down', title: '下流（手段・詳細の側）', desc: 'この要素を満たす・実現する・分解する要素' },
  { id: 'side', title: '横のつながり', desc: '依存・所属・論点・言及・CLD の因果など' },
];

const LAYER_NOTE: Partial<Record<LayerId, string>> = {
  S: 'S は人の内側の状態で、外から直接は操作できない。環境の側の操作量 u（u×S）と、システム要求 T（T→S の仮説）を介して、起きる条件を整える対象。',
  TP: '感情の遷移は仮説（暫定）。どの S から、どの順で、どの S へ移るかの見立てで、因果ループ・シミュレーション・S と T の定義には反映していない。',
  TT: '状態の遷移は仮説（暫定）。どの状態 T の遷移が感情の遷移を成り立たせるかの見立てで、T の定義・葉の依存（dependsOn）・ループ・シミュレーションには反映していない。',
  CLD: 'CLD の因果は、ループ図の矢印（＋/−）。u×S の駆動とは別の表し方なので、両方が並ぶことがある。',
};

/** 遷移の一覧（ID・名前・道筋）。highlight の要素を道筋の中で目立たせる */
function TransitionList({ g, items, onOpen, highlight }: { g: ModelGraph; items: EmotionTransition[]; onOpen: (id: string) => void; highlight?: string }) {
  if (items.length === 0) return <p className="muted small">なし</p>;
  return (
    <ul className="x-tp-list">
      {items.map((t) => (
        <li key={t.id}>
          <div className="x-row-head">
            <ElChip g={g} id={t.id} onOpen={onOpen} />
            <button className="x-name" onClick={() => onOpen(t.id)}>
              {t.name}
            </button>
          </div>
          <TransitionPath g={g} t={t} onOpen={onOpen} highlight={highlight} />
        </li>
      ))}
    </ul>
  );
}

/** 選んだ葉・成立条件・T を段に含む状態の遷移。含む並び（段の並び・変種）だけを、選んだものを目立たせて出す */
function StateTransitionHits({ g, m, items, onOpen, highlight }: { g: ModelGraph; m: ModelInput; items: StateTransition[]; onOpen: (id: string) => void; highlight: string }) {
  if (items.length === 0) return <p className="muted small">なし</p>;
  const hit = (leaves: string[]) => leaves.some((l) => l === highlight || l.startsWith(`${highlight}.`));
  return (
    <ul className="x-tp-list">
      {items.map((tt) => (
        <li key={tt.id}>
          <div className="x-row-head">
            <ElChip g={g} id={tt.id} onOpen={onOpen} />
            <button className="x-name" onClick={() => onOpen(tt.id)}>
              {tt.name}
            </button>
            <KindBadge m={m} tt={tt} />
          </div>
          {stageSequences(tt)
            .filter((sq) => hit(sq.stages.flatMap((x) => x.leaves)))
            .map((sq, i) => (
              <div key={i} className={`tt-seq ${sq.variant ? 'variant' : ''}`}>
                <div className="tt-seq-head">
                  <b className="small">{sq.variant ? `変種「${sq.variant.name}」` : '段の並び'}</b>
                  <span className="tt-tpath">{statePath(sq.stages).join(' → ')}</span>
                </div>
                <StageRow g={g} m={m} tt={tt} stages={sq.stages} onOpen={onOpen} highlight={highlight} span={sq.variant?.replaces ? variantSpan(sq.variant) : undefined} />
              </div>
            ))}
        </li>
      ))}
    </ul>
  );
}

/** 1要素に複数の関係があれば1行にまとめる。上流・下流の関係があれば、そちらに置く */
function rowsOf(g: ModelGraph, id: string): Row[] {
  const map = new Map<string, Row>();
  for (const n of neighborsOf(g, id)) {
    const row = map.get(n.element.id) ?? { element: n.element, bucket: n.bucket, rels: [] };
    if (row.bucket === 'side' && n.bucket !== 'side') row.bucket = n.bucket;
    row.rels.push({ relation: n.relation, outgoing: n.outgoing });
    map.set(n.element.id, row);
  }
  return [...map.values()];
}

function RelTag({ g, relation }: { g: ModelGraph; relation: Relation }) {
  const info = relKindInfo[relation.kind];
  const from = g.byId.get(relation.from)?.code ?? relation.from;
  const to = g.byId.get(relation.to)?.code ?? relation.to;
  const inline = relation.kind === 'cld' ? `（${relation.note}）` : '';
  return (
    <span className={`rel-tag rk-${relation.kind}`} title={relation.note && relation.kind !== 'cld' ? relation.note : undefined}>
      <small>
        {from}→{to}
      </small>
      {info.label}
      {inline}
    </span>
  );
}

function RowList({ g, rows, onOpen }: { g: ModelGraph; rows: Row[]; onOpen: (id: string) => void }) {
  if (rows.length === 0) return <p className="muted small">なし</p>;
  return (
    <>
      {groupByLayer(rows).map((grp) => (
        <div key={grp.layer} className="x-layer">
          <h4>
            {layerName(grp.layer)} <span className="muted">{grp.items.length}</span>
          </h4>
          <ul className="x-rows">
            {grp.items.map((r) => {
              const notes = r.rels.map((x) => x.relation).filter((x) => x.note && x.kind !== 'cld');
              return (
                <li key={r.element.id}>
                  <div className="x-row-head">
                    <ElChip g={g} id={r.element.id} onOpen={onOpen} />
                    <button className="x-name" onClick={() => onOpen(r.element.id)}>
                      {r.element.name}
                    </button>
                  </div>
                  <div className="x-rels">
                    {r.rels.map((x, i) => (
                      <RelTag key={i} g={g} relation={x.relation} />
                    ))}
                  </div>
                  {notes.map((x, i) => (
                    <small key={i} className="x-note">
                      {x.note}
                    </small>
                  ))}
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </>
  );
}

function ClosureChips({ g, ids, onOpen }: { g: ModelGraph; ids: string[]; onOpen: (id: string) => void }) {
  const items = ids.map((id) => ({ element: g.byId.get(id)! })).filter((x) => x.element);
  return (
    <div className="x-closure">
      {groupByLayer(items).map((grp) => (
        <div key={grp.layer}>
          <span className="muted small">
            {layerName(grp.layer)}（{grp.items.length}）
          </span>
          <div>
            {grp.items.map((x) => (
              <ElChip key={x.element.id} g={g} id={x.element.id} onOpen={onOpen} />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

export function ExplorerView({ nav, setNav, onShowStatus }: { nav: ExploreNav; setNav: (n: ExploreNav) => void; onShowStatus: () => void }) {
  const { m, g, marks, candidates } = useMemo(() => analyze(), []);
  const [query, setQuery] = useState('');
  const [layer, setLayer] = useState<LayerId | 'all'>('all');

  const current = currentOf(nav);
  const el = g.byId.get(current) ?? g.byId.get('R0')!;
  const open = (id: string) => setNav(pushNav(nav, id));
  // 別の要素へ移ったら、ページの先頭（見出しのカード）から見せる
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [el.id]);

  const list = useMemo(() => searchElements(g, query).filter((e) => layer === 'all' || e.layer === layer), [g, query, layer]);
  const rows = useMemo(() => rowsOf(g, el.id), [g, el.id]);
  const direct = new Set(rows.map((r) => r.element.id));
  const upAll = [...transitive(g, el.id, 'up')].filter((id) => !direct.has(id));
  const downAll = [...transitive(g, el.id, 'down')].filter((id) => !direct.has(id));
  const related = candidates.filter((c) => c.reasons.some((r) => r.ids.includes(el.id)));
  const issueMarks = (marks.get(el.id) ?? []).filter((x) => x.via === 'issue');
  const trail = nav.stack.slice(Math.max(0, nav.pos - 7), nav.pos + 1);
  const tp = m.transitions.find((x) => x.id === el.id);
  const tpGroup = m.transitionGroups.find((x) => x.code === el.id);
  const thru = transitionsThrough(m.transitions, el.id);
  const hasThru = thru.outgoing.length + thru.incoming.length + thru.released.length + thru.lost.length > 0;
  // 状態の遷移（仮説）
  const stt = m.stateTransitions.find((x) => x.id === el.id);
  const sttUsing = stt ? hypothesesUsing(m.transitionHypotheses, stt.id) : [];
  const tpHyps = tp ? hypothesesOf(m.transitionHypotheses, tp.id) : [];
  const tpExits = tp ? backflowsOfExit(m.stateTransitions, tp.id) : [];
  const isTOrLeaf = el.kind === 'leaf' || el.kind === 'condition' || (el.kind === 'requirement' && m.targetStates.some((x) => x.id === el.id));
  const ttHits = isTOrLeaf ? stateTransitionsContaining(m.stateTransitions, el.id) : [];
  const ttBreaks = isTOrLeaf ? backflowsBreaking(m.stateTransitions, el.id) : [];
  /** 状態の遷移は、段・変種・逆流・支える遷移を下に構造として出すので、文字の写しは出さない */
  const sttStructured = (k: string) => k === '環境の側で起きていること' || k === '段の並び' || k.startsWith('変種「') || k === '崩れると起きる逆流' || k === '支える感情の遷移' || k === '注記';

  return (
    <div className="explorer">
      <aside className="card x-list">
        <input className="x-search" placeholder="ID・名前・本文で検索（例：S2、危機、IF-23）" value={query} onChange={(e) => setQuery(e.target.value)} />
        <select value={layer} onChange={(e) => setLayer(e.target.value as LayerId | 'all')}>
          <option value="all">すべての層（{g.elements.length}）</option>
          {LAYERS.map((l) => (
            <option key={l.id} value={l.id}>
              {l.name}（{g.elements.filter((e) => e.layer === l.id).length}）
            </option>
          ))}
        </select>
        <div className="x-list-body">
          {groupByLayer(list.map((element) => ({ element }))).map((grp) => (
            <div key={grp.layer}>
              <h4>{layerName(grp.layer)}</h4>
              {grp.items.map(({ element: e }) => (
                <button key={e.id} className={`x-item ${e.id === el.id ? 'sel' : ''}`} onClick={() => open(e.id)} title={elementKindLabel[e.kind]}>
                  <b>{e.code}</b> {e.name}
                </button>
              ))}
            </div>
          ))}
          {list.length === 0 && <p className="muted small">該当なし</p>}
        </div>
      </aside>

      <div className="x-main">
        <div className="x-toolbar">
          <button disabled={nav.pos === 0} onClick={() => setNav(backNav(nav))}>
            ← 戻る
          </button>
          <button disabled={nav.pos >= nav.stack.length - 1} onClick={() => setNav(forwardNav(nav))}>
            進む →
          </button>
          <span className="x-trail">
            {trail.map((id, i) => (
              <span key={`${id}-${i}`}>
                {i > 0 && <i>›</i>}
                <button className={id === current ? 'cur' : ''} onClick={() => setNav({ ...nav, pos: nav.pos - (trail.length - 1 - i) })}>
                  {g.byId.get(id)?.code ?? id}
                </button>
              </span>
            ))}
          </span>
        </div>

        <section className="card x-head">
          <div className="x-title">
            <span className={`xchip big ly-${el.layer}`}>{el.code}</span>
            <h2>{el.name}</h2>
            <MarkBadges marks={marks.get(el.id)} />
          </div>
          <p className="muted small">
            {layerName(el.layer)} ／ {elementKindLabel[el.kind]}
            {el.sub ? ` ／ ${el.sub}` : ''}
          </p>
          {LAYER_NOTE[el.layer] && <p className="x-layer-note">{LAYER_NOTE[el.layer]}</p>}
          {el.texts.length > 0 && (
            <dl className="x-texts">
              {/* 遷移の道筋は、下に ID を押せる形で出すので、文字の写しは出さない */}
              {el.texts.filter(([k]) => !(tp && k === '道筋') && !(stt && sttStructured(k))).map(([k, v], i) => (
                <div key={i}>
                  <dt>{k}</dt>
                  <dd>{v}</dd>
                </div>
              ))}
            </dl>
          )}
          {tp && (
            <div className="x-tp">
              <b className="small">道筋</b>
              <div>
                <TransitionPath g={g} t={tp} onOpen={open} />
              </div>
              <b className="small">既存要素との関係</b>
              {tp.relations.length > 0 ? <TransitionRelations g={g} relations={tp.relations} onOpen={open} /> : <p className="muted small">なし（いまのモデルに、この遷移にあたる記述が無い）</p>}
            </div>
          )}
          {stt && (
            <div className="x-tp">
              <StateTransitionBody g={g} m={m} tt={stt} onOpen={open} />
              <b className="small">この状態の遷移を含む仮説</b>
              {sttUsing.length === 0 ? (
                <p className="muted small">なし</p>
              ) : (
                <ul className="x-tp-list">
                  {sttUsing.map((h, i) => (
                    <li key={i}>
                      <div className="x-row-head">
                        <ElChip g={g} id={h.transition} onOpen={open} />
                        <span className="small">{g.byId.get(h.transition)?.name}</span>
                      </div>
                      <HypothesisChain g={g} m={m} h={h} onOpen={open} />
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
          {tpGroup && (
            <div className="x-tp">
              {tpGroup.relations && (
                <>
                  <b className="small">群として既存要素と持つ関係</b>
                  <TransitionRelations g={g} relations={tpGroup.relations} onOpen={open} />
                </>
              )}
              <b className="small">この群の遷移</b>
              <TransitionList g={g} items={m.transitions.filter((x) => x.group === tpGroup.id)} onOpen={open} />
            </div>
          )}
          {issueMarks.length > 0 && (
            <p className="small">
              論点：
              {[...new Set(issueMarks.map((x) => x.source))].map((oi) => (
                <ElChip key={oi} g={g} id={oi} onOpen={open} withName />
              ))}
            </p>
          )}
          {related.length > 0 && (
            <div className="x-cands">
              <b className="small">この要素が根拠に入っている「次に考える問い」の候補</b>
              <ul>
                {related.map((c) => (
                  <li key={c.key}>
                    <span className={`cat-badge cat-${c.category}`}>{categoryLabel[c.category]}</span>
                    {c.title}
                  </li>
                ))}
              </ul>
              <button className="link-btn small" onClick={onShowStatus}>
                「状況と次の論点」で根拠を見る →
              </button>
            </div>
          )}
        </section>

        {(tpHyps.length > 0 || tpExits.length > 0) && (
          <section className="card x-bucket b-tt">
            <h3>
              状態の遷移（仮説） <span className="muted small">{tpHyps.length > 0 ? `${el.code} を成り立たせる状態 T の遷移の並び（仮説 ${tpHyps.length}）` : `${el.code} を起こしうる、崩れる側の状態の遷移`}</span>
            </h3>
            {tpHyps.map((h, i) => (
              <HypothesisDetail key={i} g={g} m={m} h={h} onOpen={open} />
            ))}
            {tpExits.length > 0 && (
              <ul className="x-tp-list">
                {tpExits.map(({ tt, backflow }) => (
                  <li key={`${tt.id}-${backflow.variant ?? ''}`}>
                    <div className="x-row-head">
                      <ElChip g={g} id={tt.id} onOpen={open} />
                      <button className="x-name" onClick={() => open(tt.id)}>
                        {tt.name}
                      </button>
                      <KindBadge m={m} tt={tt} />
                    </div>
                    <span className="tt-breaks">
                      <span className="muted small">崩れる：</span>
                      {backflow.breaks.map((x) => (
                        <ElChip key={x} g={g} id={x} onOpen={open} />
                      ))}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}

        {(ttHits.length > 0 || ttBreaks.length > 0) && (
          <section className="card x-bucket b-tt">
            <h3>
              状態の遷移（仮説） <span className="muted small">{el.code} を段に含む状態の遷移と、{el.code} が崩れると起きる逆流</span>
            </h3>
            <div className="x-buckets">
              <div>
                <h4>
                  段に含む <span className="muted">{ttHits.length}</span>
                </h4>
                <StateTransitionHits g={g} m={m} items={ttHits} onOpen={open} highlight={el.id} />
              </div>
              <div>
                <h4>
                  崩れると起きる逆流 <span className="muted">{ttBreaks.length}</span>
                </h4>
                {ttBreaks.length === 0 ? (
                  <p className="muted small">なし</p>
                ) : (
                  <ul className="x-tp-list">
                    {ttBreaks.map(({ tt, backflow }) => (
                      <li key={`${tt.id}-${backflow.exit}-${backflow.variant ?? ''}`}>
                        <div className="x-row-head">
                          <ElChip g={g} id={backflow.exit} onOpen={open} />
                          <span className="small">{g.byId.get(backflow.exit)?.name}</span>
                        </div>
                        <span className="tt-breaks">
                          <span className="muted small">状態の遷移</span>
                          <ElChip g={g} id={tt.id} onOpen={open} />
                          <span className="muted small">で崩れる：</span>
                          {backflow.breaks.map((x) => (
                            <ElChip key={x} g={g} id={x} onOpen={open} />
                          ))}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </section>
        )}

        {hasThru && (
          <section className="card x-bucket b-tp">
            <h3>
              感情の遷移（仮説） <span className="muted small">{el.code} から出ていく遷移と、{el.code} に入ってくる遷移。途中の歩は両方に入る</span>
            </h3>
            <div className="x-buckets">
              <div>
                <h4>
                  出ていく <span className="muted">{thru.outgoing.length}</span>
                </h4>
                <TransitionList g={g} items={thru.outgoing} onOpen={open} highlight={el.id} />
              </div>
              <div>
                <h4>
                  入ってくる <span className="muted">{thru.incoming.length}</span>
                </h4>
                <TransitionList g={g} items={thru.incoming} onOpen={open} highlight={el.id} />
              </div>
            </div>
            {(thru.released.length > 0 || thru.lost.length > 0) && (
              <div className="x-buckets">
                {thru.released.length > 0 && (
                  <div>
                    <h4>
                      {el.code} を降ろす <span className="muted">{thru.released.length}</span>
                    </h4>
                    <TransitionList g={g} items={thru.released} onOpen={open} highlight={el.id} />
                  </div>
                )}
                {thru.lost.length > 0 && (
                  <div>
                    <h4>
                      {el.code} を失う <span className="muted">{thru.lost.length}</span>
                    </h4>
                    <TransitionList g={g} items={thru.lost} onOpen={open} highlight={el.id} />
                  </div>
                )}
              </div>
            )}
          </section>
        )}

        <div className="x-buckets">
          {BUCKETS.filter((b) => b.id !== 'side').map((b) => (
            <section key={b.id} className={`card x-bucket b-${b.id}`}>
              <h3>
                {b.title} <span className="muted small">{b.desc}</span>
              </h3>
              <RowList g={g} rows={rows.filter((r) => r.bucket === b.id)} onOpen={open} />
              {b.id === 'up' && upAll.length > 0 && (
                <details className="x-more">
                  <summary>さらに上流（推移的に辿れる要素 {upAll.length}）</summary>
                  <ClosureChips g={g} ids={upAll} onOpen={open} />
                </details>
              )}
              {b.id === 'down' && downAll.length > 0 && (
                <details className="x-more">
                  <summary>さらに下流（推移的に辿れる要素 {downAll.length}）</summary>
                  <ClosureChips g={g} ids={downAll} onOpen={open} />
                </details>
              )}
            </section>
          ))}
        </div>
        <section className="card x-bucket b-side">
          <h3>
            {BUCKETS[2].title} <span className="muted small">{BUCKETS[2].desc}</span>
          </h3>
          <RowList g={g} rows={rows.filter((r) => r.bucket === 'side')} onOpen={open} />
        </section>
      </div>
    </div>
  );
}
