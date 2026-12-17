import { useState } from 'react';
import { aspects, contextOf, knownFailures, t1Chain } from '../model/context';
import { itemRefs, objectOf, workScenes } from '../model/contextObjects';

const dot = (on: boolean) => (on ? <span className="mk on">●</span> : <span className="mk">·</span>);

function ChipLinks({ links }: { links: string[] }) {
  if (links.length === 0) return <small className="muted">—</small>;
  return (
    <>
      {links.map((l) => (
        <span key={l} className={`chip link ${/^T\d-A/.test(l) ? 'item' : ''}`}>
          {l}
        </span>
      ))}
    </>
  );
}

function Refs({ itemId, onSelectObject }: { itemId: string; onSelectObject: (id: string) => void }) {
  const refs = itemRefs[itemId] ?? [];
  if (refs.length === 0) return <small className="muted">条件（変化・制約）</small>;
  const scenes = refs.filter((r) => /^W\d$/.test(r));
  const objs = refs.filter((r) => !/^W\d$/.test(r));
  return (
    <>
      {objs.map((r) => (
        <button key={r} className="chip obj-chip" onClick={() => onSelectObject(r)} title={objectOf(r).name}>
          {objectOf(r).short}
        </button>
      ))}
      {scenes.length > 0 && (
        <span className="chip scene-chip" title={scenes.map((r) => workScenes.find((s) => s.id === r)?.name).join('、')}>
          {scenes.length === workScenes.length ? '全場面' : scenes.join('・')}
        </span>
      )}
    </>
  );
}

/** 6側面を、オブジェクトと場面を点検するための観点として使う */
export function ChecklistSection({ step, onSelectObject }: { step: number; onSelectObject: (id: string) => void }) {
  const [keyOnly, setKeyOnly] = useState(false);
  const items = contextOf('T1');

  return (
    <section className="card">
      <div className="sec-head">
        <div className="step">{step}</div>
        <div>
          <h2>点検の観点：6つの側面と、T1 で考慮すべきこと</h2>
          <p className="lead">
            オブジェクトと場面を洗い出したあと、抜けがないかを確かめる観点として、6つの側面を使う。側面は、<b>設計者が答えなければならない問いの種類</b>で切っている。各項目は、オブジェクトの属性・場面・制度のどれに属するかを、右の列で示す。
          </p>
        </div>
      </div>

      <div className="scroll-x">
        <table className="states aspects">
          <thead>
            <tr>
              <th>側面</th>
              <th>設計者の問い</th>
              <th>扱うもの</th>
              <th>扱わないもの（境界）</th>
              <th>欠くと決められないこと</th>
            </tr>
          </thead>
          <tbody>
            {aspects.map((a) => (
              <tr key={a.id}>
                <th>
                  <span className="sid">{a.id}</span>
                  {a.name}
                  <small className="en">{a.nameEn}</small>
                </th>
                <td className="q">{a.question}</td>
                <td>{a.scope}</td>
                <td className="muted">{a.excludes}</td>
                <td>{a.ifMissing}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h3 className="mt">6側面で抜けがないかの確認（T1）</h3>
      <div className="two-col">
        <div>
          <h3>(1) T1 が成立するまでの連鎖</h3>
          <table className="states matrix">
            <thead>
              <tr>
                <th>段階</th>
                {aspects.map((a) => (
                  <th key={a.id} title={a.name}>
                    {a.id}
                    <small>{a.name}</small>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {t1Chain.map((s) => (
                <tr key={s.id}>
                  <th>
                    <span className="sid">{s.id}</span>
                    {s.label}
                    <small className="why">{s.detail}</small>
                  </th>
                  {aspects.map((a) => (
                    <td key={a.id}>{dot(s.aspects.includes(a.id))}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div>
          <h3>(2) 既知の失敗モード</h3>
          <table className="states matrix">
            <thead>
              <tr>
                <th>失敗モード</th>
                {aspects.map((a) => (
                  <th key={a.id} title={a.name}>
                    {a.id}
                    <small>{a.name}</small>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {knownFailures.map((f) => (
                <tr key={f.id}>
                  <th>
                    <span className="sid">{f.id}</span>
                    {f.label}
                    <small className="why">出典：{f.source}</small>
                  </th>
                  {aspects.map((a) => (
                    <td key={a.id}>{dot(f.aspects.includes(a.id))}</td>
                  ))}
                </tr>
              ))}
              <tr className="sum">
                <th>この側面の T1 項目数</th>
                {aspects.map((a) => (
                  <td key={a.id}>
                    <b>{items.filter((c) => c.aspect === a.id).length}</b>
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      </div>
      <div className="out-scope">
        <b>この確認の限界</b>
        <ul>
          <li>側面が互いに独立で、過不足がないことの証明ではない。上の2つの確認で、いまの時点では漏れが見つからない、という状態。</li>
          <li>連鎖と失敗モードは、これまでの設計書とモデルから私が整理したもの。実際の組織の事例で当てはめ、漏れが見つかれば側面を追加・分割する。</li>
        </ul>
      </div>

      <h3 className="mt">T1「課題が自分ごととして見えている」で考慮すべきこと（34項目）</h3>
      <div className="toolbar">
        <label>
          <input type="checkbox" checked={keyOnly} onChange={(e) => setKeyOnly(e.target.checked)} /> ★ 設計を大きく左右するものだけ表示（
          {items.filter((c) => c.key).length} / {items.length}）
        </label>
      </div>
      {aspects.map((a) => {
        const rows = items.filter((c) => c.aspect === a.id && (!keyOnly || c.key));
        if (rows.length === 0) return null;
        return (
          <div key={a.id} className="aspect-block">
            <h3>
              <span className="sid">{a.id}</span>
              {a.name}
              <small>{a.question}</small>
            </h3>
            <div className="scroll-x">
              <table className="states ctx">
                <thead>
                  <tr>
                    <th>考慮すべきこと</th>
                    <th>組織ごとに異なりうる状況</th>
                    <th>T1 の設計への影響</th>
                    <th>関連するオブジェクト・場面</th>
                    <th>モデル上の関連</th>
                    <th>他の T</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((c) => (
                    <tr key={c.id} className={c.key ? 'key' : ''}>
                      <th>
                        {c.key && <span className="key-mark">★</span>}
                        {c.name}
                        <small className="why">{c.id}</small>
                      </th>
                      <td>{c.variation}</td>
                      <td>{c.impact}</td>
                      <td>
                        <Refs itemId={c.id} onSelectObject={onSelectObject} />
                      </td>
                      <td>
                        <ChipLinks links={c.links} />
                      </td>
                      <td className="nowrap">
                        {c.cross ? (
                          c.cross.map((t) => (
                            <span key={t} className="chip t">
                              {t}
                            </span>
                          ))
                        ) : (
                          <small className="muted">—</small>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        );
      })}
    </section>
  );
}
