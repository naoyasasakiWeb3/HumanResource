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
import { categoryLabel } from '../analysis/rules';
import { ElChip, MarkBadges } from './ElementChip';
import { backNav, currentOf, type ExploreNav, forwardNav, pushNav } from './exploreNav';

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
  CLD: 'CLD の因果は、ループ図の矢印（＋/−）。u×S の駆動とは別の表し方なので、両方が並ぶことがある。',
};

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
  const { g, marks, candidates } = useMemo(() => analyze(), []);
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
              {el.texts.map(([k, v], i) => (
                <div key={i}>
                  <dt>{k}</dt>
                  <dd>{v}</dd>
                </div>
              ))}
            </dl>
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
