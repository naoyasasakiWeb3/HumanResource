import { useMemo, useState } from 'react';
import { analyze } from '../analysis';
import { elementKindLabel, layerName } from '../analysis/graph';
import { type Category, categoryLabel, RULES, type RuleId } from '../analysis/rules';
import { markLabel, MARK_KINDS } from '../analysis/status';
import { validateModel } from '../model/traceability';
import { ElChip } from './ElementChip';

const CATS: Category[] = ['question', 'known', 'intended'];
const prioLabel = { 1: '高', 2: '中', 3: '低' } as const;

export function StatusView({ onOpen }: { onOpen: (id: string) => void }) {
  const { m, g, summary, candidates } = useMemo(() => analyze(), []);
  const issues = useMemo(() => validateModel(), []);
  const [show, setShow] = useState<Record<Category, boolean>>({ question: true, known: true, intended: true });
  const [rule, setRule] = useState<RuleId | 'all'>('all');

  const count = (c: Category, r?: RuleId) => candidates.filter((x) => x.category === c && (!r || x.rule === r)).length;
  const shown = candidates.filter((c) => show[c.category] && (rule === 'all' || c.rule === rule));
  const ruleName = (id: RuleId) => RULES.find((r) => r.id === id)!.name;

  return (
    <div className="status-view">
      <section className="card">
        <h2>状況と次の論点</h2>
        <p className="lead muted">
          モデル（<code>src/model</code>・<code>src/sim</code>）を読み、層ごとの状態と、規則で見つけた「つながりの抜け・食い違い」を一覧にします。規則の結果は<b>結論ではなく、次に考える問いの候補</b>です。根拠の ID を押すと「辿る」で開きます。
        </p>
        <div className="st-kpis">
          <div className="kpi card">
            <small>要素</small>
            <b>{g.elements.length}</b>
            <span className="muted">関係 {g.relations.length}</span>
          </div>
          {CATS.map((c) => (
            <div key={c} className={`kpi card cat-k-${c}`}>
              <small>{categoryLabel[c]}</small>
              <b>{count(c)}</b>
              <span className="muted">{c === 'question' ? `優先度 高 ${candidates.filter((x) => x.category === c && x.priority === 1).length}` : c === 'known' ? '論点 OI で管理中' : '規則に当たるが意図が書かれている'}</span>
            </div>
          ))}
          <div className={`kpi card ${issues.some((i) => i.severity === 'error') ? 'cat-k-question' : ''}`}>
            <small>既存の検証（validateModel）</small>
            <b>
              {issues.filter((i) => i.severity === 'error').length} / {issues.filter((i) => i.severity === 'warning').length}
            </b>
            <span className="muted">エラー / 警告</span>
          </div>
        </div>
        {issues.length > 0 && (
          <ul className="plain small">
            {issues.map((i, k) => (
              <li key={k} className={i.severity === 'error' ? 'ng-text' : 'warn-text'}>
                {i.severity === 'error' ? 'エラー' : '警告'}：{i.message}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="card">
        <h3>層ごとの要素の数と状態</h3>
        <p className="muted small">
          「設計済み」は、本体（status 項目と本文）に保留・暫定・仮置き・未決・未着手の印がない要素。本文の印は「仮置き」「暫定」「保留」「未決・未定・未設計」「まだ…変数／モデルにない」「未着手」から拾う。「論点」は論点 OI の関連要素（relates）。
        </p>
        <div className="scroll-x">
          <table className="st-table">
            <thead>
              <tr>
                <th>層</th>
                <th>種類</th>
                <th className="num">数</th>
                <th className="num">設計済み</th>
                {MARK_KINDS.map((k) => (
                  <th key={k}>
                    <span className={`mk-badge mk-${k}`}>{markLabel[k]}</span>
                  </th>
                ))}
                <th>論点</th>
                <th>補足</th>
              </tr>
            </thead>
            <tbody>
              {summary.map((s, i) => (
                <tr key={`${s.layer}-${s.kind}`} className={i === 0 || summary[i - 1].layer !== s.layer ? 'first' : ''}>
                  <th>{i === 0 || summary[i - 1].layer !== s.layer ? layerName(s.layer) : ''}</th>
                  <td>{elementKindLabel[s.kind]}</td>
                  <td className="num">{s.total}</td>
                  <td className="num">{s.designed}</td>
                  {MARK_KINDS.map((k) => (
                    <td key={k} className="ids">
                      {s.marked[k].length > 0 && (
                        <>
                          <b>{s.marked[k].length}</b>{' '}
                          {s.marked[k].slice(0, 8).map((id) => (
                            <ElChip key={id} g={g} id={id} onOpen={onOpen} />
                          ))}
                        </>
                      )}
                    </td>
                  ))}
                  <td className="num">{s.inIssues.length || ''}</td>
                  <td className="notes">
                    {s.notes.map((n, j) => (
                      <div key={j}>{n}</div>
                    ))}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="card open-issues">
        <div className="oi-head">
          <h3>論点 OI（保留・暫定）</h3>
          <span className="muted small">openIssues.ts。関連要素（relates）と、本文で言及している要素</span>
        </div>
        <ul>
          {m.openIssues.map((o) => {
            const mentioned = g.relations.filter((r) => r.from === o.id && r.kind === 'mention').map((r) => r.to);
            const cands = candidates.filter((c) => c.issues.includes(o.id));
            return (
              <li key={o.id}>
                <span className={`oi-badge ${o.status}`}>{o.status === 'on-hold' ? '保留' : '暫定'}</span>
                <div>
                  <b>
                    <ElChip g={g} id={o.id} onOpen={onOpen} /> {o.title}
                  </b>
                  <p>{o.detail}</p>
                  <div className="st-rel">
                    <span className="muted">関連：</span>
                    {[...o.relates, ...(o.refs ?? [])].map((r) => (
                      <ElChip key={r} g={g} id={r} onOpen={onOpen} />
                    ))}
                    {mentioned.length > 0 && (
                      <>
                        <span className="muted">　本文で言及：</span>
                        {mentioned.map((r) => (
                          <ElChip key={r} g={g} id={r} onOpen={onOpen} />
                        ))}
                      </>
                    )}
                    {cands.length > 0 && <span className="muted">　この論点に関わる候補 {cands.length} 件</span>}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="card">
        <h3>次に考える問い（候補）</h3>
        <div className="st-filter">
          {CATS.map((c) => (
            <label key={c} className={`cat-toggle cat-${c}`}>
              <input type="checkbox" checked={show[c]} onChange={(e) => setShow({ ...show, [c]: e.target.checked })} />
              {categoryLabel[c]}（{count(c)}）
            </label>
          ))}
          <select value={rule} onChange={(e) => setRule(e.target.value as RuleId | 'all')}>
            <option value="all">すべての規則</option>
            {RULES.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}（{candidates.filter((x) => x.rule === r.id).length}）
              </option>
            ))}
          </select>
        </div>
        <ul className="cands">
          {shown.map((c) => (
            <li key={c.key} className={`cand cat-${c.category}`}>
              <div className="cand-head">
                <span className={`cat-badge cat-${c.category}`}>{categoryLabel[c.category]}</span>
                {c.category === 'question' && <span className={`prio p${c.priority}`}>優先度 {prioLabel[c.priority]}</span>}
                <b>{c.title}</b>
              </div>
              <div className="cand-meta">
                <span className="tag">規則：{ruleName(c.rule)}</span>
                {c.issues.map((o) => (
                  <ElChip key={o} g={g} id={o} onOpen={onOpen} />
                ))}
              </div>
              <ul className="reasons">
                {c.reasons.map((r, i) => (
                  <li key={i}>
                    <span className="r-ids">
                      {[...new Set(r.ids)].map((id) => (
                        <ElChip key={id} g={g} id={id} onOpen={onOpen} />
                      ))}
                    </span>
                    <span>{r.text}</span>
                  </li>
                ))}
              </ul>
            </li>
          ))}
          {shown.length === 0 && <p className="muted">該当する候補はありません。</p>}
        </ul>
      </section>

      <section className="card">
        <h3>規則の一覧</h3>
        <p className="muted small">
          規則は <code>src/analysis/rules.ts</code>。モデルの意図（スコープの main/assist/limit、リンクの強さ、guardedSceneLinks、IF の出どころ、失敗モードの出どころ など）を読み、当たっても意図が書かれていれば「意図どおり」に分ける。
        </p>
        <div className="scroll-x">
          <table className="st-table rules">
            <thead>
              <tr>
                <th>規則</th>
                <th>確かめること</th>
                <th>モデルの意図の読み方</th>
                <th className="num">問い</th>
                <th className="num">既知</th>
                <th className="num">意図どおり</th>
              </tr>
            </thead>
            <tbody>
              {RULES.map((r) => (
                <tr key={r.id}>
                  <th>
                    <button className="link-btn" onClick={() => setRule(r.id)}>
                      {r.name}
                    </button>
                  </th>
                  <td>{r.checks}</td>
                  <td className="muted">{r.reads}</td>
                  {CATS.map((c) => (
                    <td key={c} className="num">
                      {count(c, r.id) || <span className="muted">0</span>}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
