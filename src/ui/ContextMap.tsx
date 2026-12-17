import { contextItems } from '../model/context';
import {
  ctxObjects,
  flowKindLabel,
  itemsOfObject,
  kindLabel,
  kindOrder,
  objectOf,
  sceneGroupLabel,
  scenesOfObject,
  workScenes,
  zoneLabel,
  zoneOrder,
  type FlowKind,
  type SceneGroup,
  type WorkScene,
  type WorkSceneId,
} from '../model/contextObjects';
import { controls } from '../model/controls';
import { logicalInterfaces } from '../model/rflp';
import { targetStates } from '../model/scope';

interface CommonProps {
  selObj: string | null;
  onSelectObject: (id: string | null) => void;
}

const FLOW_KINDS: FlowKind[] = ['info', 'action', 'reaction', 'rule'];

/* ---------------------------------------------------------------- */
/* オブジェクトの詳細パネル                                              */
/* ---------------------------------------------------------------- */
export function ObjectDetail({ id, onSelectScene }: { id: string | null; onSelectScene: (s: WorkSceneId) => void }) {
  if (!id) return <aside className="causal-panel">オブジェクトを選択すると、詳細を表示します。</aside>;
  const o = objectOf(id);
  const items = itemsOfObject(id).map((i) => contextItems.find((c) => c.id === i)!);
  const scenes = scenesOfObject(id);
  return (
    <aside className="causal-panel">
      <h3>
        <span className={`kind-dot k-${o.kind}`} />
        {o.name}
      </h3>
      <p className="tags">
        <span className={`chip kind-chip k-${o.kind}`}>{kindLabel[o.kind]}</span>
        <span className={`chip zone-chip z-${o.zone}`} title={zoneLabel[o.zone].desc}>
          {zoneLabel[o.zone].name}
        </span>
        {o.logical.map((l) => (
          <span key={l} className="chip">
            {l}
          </span>
        ))}
      </p>
      <p>{o.desc}</p>
      <dl>
        <dt>考慮すべきこと</dt>
        <dd>{o.watch}</dd>
        <dt>運ぶモデルの変数</dt>
        <dd>
          {o.carries.length === 0 ? (
            <small className="muted">—</small>
          ) : (
            o.carries.map((v) => (
              <span key={v} className="chip u">
                {v}
              </span>
            ))
          )}
        </dd>
        <dt>登場する場面</dt>
        <dd>
          {scenes.map((s) => (
            <button key={s} className="chip scene-chip" onClick={() => onSelectScene(s)} title={workScenes.find((x) => x.id === s)!.name}>
              {s}
            </button>
          ))}
        </dd>
        {items.length > 0 && (
          <>
            <dt>6側面の点検で挙がった項目（T1）</dt>
            <dd>
              <ul className="plain">
                {items.map((c) => (
                  <li key={c.id}>
                    <b>
                      {c.key && <span className="key-mark">★</span>}
                      {c.name}
                    </b>
                    <small>{c.impact}</small>
                  </li>
                ))}
              </ul>
            </dd>
          </>
        )}
      </dl>
    </aside>
  );
}

/* ---------------------------------------------------------------- */
/* 1. オブジェクトマップ（種類 × 設計との距離）                            */
/* ---------------------------------------------------------------- */
export function ObjectMapSection({ step, selObj, onSelectObject, onSelectScene }: CommonProps & { step: number; onSelectScene: (s: WorkSceneId) => void }) {
  return (
    <section className="card">
      <div className="sec-head">
        <div className="step">{step}</div>
        <div>
          <h2>設計対象の周囲にいるオブジェクト</h2>
          <p className="lead">
            人・役割だけでなく、場・道具・情報・制度・場所も含める。T の失敗モードの多くは、物ではなく制度や情報の側に出るため。人は人物ではなく<b>役割</b>で扱い、同じ人が場面により上長にも部下にもなる。縦は種類、横は設計との距離（変えられるか）。{ctxObjects.length}件。
          </p>
        </div>
      </div>
      <div className="causal-layout">
        <div className="scroll-x">
          <table className="states omap">
            <thead>
              <tr>
                <th>種類</th>
                {zoneOrder.map((z) => (
                  <th key={z} className={`zone-h z-${z}`}>
                    {zoneLabel[z].name}
                    <small>{zoneLabel[z].desc}</small>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {kindOrder.map((k) => (
                <tr key={k}>
                  <th>
                    <span className={`kind-dot k-${k}`} />
                    {kindLabel[k]}
                  </th>
                  {zoneOrder.map((z) => (
                    <td key={z}>
                      {ctxObjects
                        .filter((o) => o.kind === k && o.zone === z)
                        .map((o) => (
                          <button
                            key={o.id}
                            className={`obj-chip k-${k} ${selObj === o.id ? 'sel' : ''}`}
                            onClick={() => onSelectObject(selObj === o.id ? null : o.id)}
                            title={o.name}
                          >
                            {o.short}
                          </button>
                        ))}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          <p className="muted small">
            ※ 「設計対象」は、P 層の施策（統合ダッシュボード P14、3行実験宣言 P11、実験枠 P12、ガードレール P13、学習ログ P17）と、課題オーナーという役割。「調整可能な隣接」は、既存のもので、連携・運用の変更はできるが、置き換えは限定的。「所与」は、設計が合わせるしかない前提。
          </p>
        </div>
        <ObjectDetail id={selObj} onSelectScene={onSelectScene} />
      </div>
    </section>
  );
}

/* ---------------------------------------------------------------- */
/* 2. 業務場面ごとの図                                                   */
/* ---------------------------------------------------------------- */
const VW = 1000;
const VH = 650;
const CX = 500;
const CY = 330;
const RX = 392;
const RY = 255;
const NW = 148;
const NH = 46;

interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

function clip(b: Box, tx: number, ty: number) {
  const dx = tx - b.x;
  const dy = ty - b.y;
  const hw = b.w / 2 + 4;
  const hh = b.h / 2 + 4;
  const s = Math.min(hw / Math.abs(dx || 1e-9), hh / Math.abs(dy || 1e-9));
  return { x: b.x + dx * s, y: b.y + dy * s };
}

function SceneDiagram({ scene, selObj, onSelectObject }: { scene: WorkScene } & CommonProps) {
  const pos = new Map<string, Box>();
  pos.set('member', { x: CX, y: CY, w: 150, h: 58 });
  scene.ring.forEach((id, i) => {
    const th = -Math.PI / 2 + (2 * Math.PI * i) / scene.ring.length;
    pos.set(id, { x: CX + RX * Math.cos(th), y: CY + RY * Math.sin(th), w: NW, h: NH });
  });
  const selInScene = !!selObj && pos.has(selObj);

  return (
    <svg viewBox={`0 0 ${VW} ${VH}`} width="100%" style={{ minWidth: 820 }} className="ctx-diagram">
      <defs>
        {FLOW_KINDS.map((k) => (
          <marker key={k} id={`fa-${k}`} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto">
            <path d="M0,0 L10,5 L0,10 z" className={`fa-head fe-${k}`} />
          </marker>
        ))}
      </defs>

      {scene.flows.map((f, i) => {
        const a = pos.get(f.from)!;
        const b = pos.get(f.to)!;
        const reverse = scene.flows.some((o) => o.from === f.to && o.to === f.from);
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const len = Math.hypot(dx, dy) || 1;
        const bend = reverse ? 30 : 12;
        const cx = (a.x + b.x) / 2 + (-dy / len) * bend;
        const cy = (a.y + b.y) / 2 + (dx / len) * bend;
        const p1 = clip(a, cx, cy);
        const p2 = clip(b, cx, cy);
        const bx = 0.25 * p1.x + 0.5 * cx + 0.25 * p2.x;
        const by = 0.25 * p1.y + 0.5 * cy + 0.25 * p2.y;
        const on = !selInScene || f.from === selObj || f.to === selObj;
        return (
          <g key={i} className={`ctx-flow fe-${f.kind} ${on ? '' : 'dim'}`}>
            <path d={`M${p1.x},${p1.y} Q${cx},${cy} ${p2.x},${p2.y}`} markerEnd={`url(#fa-${f.kind})`}>
              <title>{`${i + 1}. ${objectOf(f.from).short} → ${objectOf(f.to).short}：${f.label}`}</title>
            </path>
            <circle cx={bx} cy={by} r={10} />
            <text x={bx} y={by + 4} textAnchor="middle">
              {i + 1}
            </text>
          </g>
        );
      })}

      {[...pos.entries()].map(([id, b]) => {
        const o = objectOf(id);
        const isMember = id === 'member';
        const connected = !selInScene || id === selObj || scene.flows.some((f) => (f.from === selObj && f.to === id) || (f.to === selObj && f.from === id));
        return (
          <g
            key={id}
            className={`ctx-node k-${o.kind} z-${o.zone} ${isMember ? 'center' : ''} ${selObj === id ? 'sel' : ''} ${connected ? '' : 'dim'}`}
            onClick={() => onSelectObject(selObj === id ? null : id)}
          >
            <rect x={b.x - b.w / 2} y={b.y - b.h / 2} width={b.w} height={b.h} rx={isMember ? 29 : 9} />
            <text x={b.x} y={b.y - 2} textAnchor="middle" className="nm">
              {o.short}
            </text>
            <text x={b.x} y={b.y + 13} textAnchor="middle" className="kd">
              {isMember ? '当事者' : kindLabel[o.kind]}
            </text>
            <title>{o.name}</title>
          </g>
        );
      })}
    </svg>
  );
}

export function SceneSection({
  step,
  sceneId,
  onSelectScene,
  selObj,
  onSelectObject,
}: CommonProps & { step: number; sceneId: WorkSceneId; onSelectScene: (s: WorkSceneId) => void }) {
  const scene = workScenes.find((s) => s.id === sceneId)!;
  const groups: SceneGroup[] = ['loop', 'routine', 'exception'];

  return (
    <section className="card">
      <div className="sec-head">
        <div className="step">{step}</div>
        <div>
          <h2>業務場面ごとの、周囲のオブジェクトとやりとり</h2>
          <p className="lead">
            構成員を中央に置き、その場面で関わるオブジェクトを周囲に並べて、情報・依頼・反応・制約の流れを矢印で示す。矢印の番号は、下の表の行に対応する。オブジェクトを選ぶと、そのやりとりを強調する。心理的シーン（S1〜S10）と区別するため、業務の場面は <b>W</b> と呼ぶ。
          </p>
        </div>
      </div>

      <div className="scene-picker">
        {groups.map((g) => (
          <div key={g} className="sp-group">
            <small>{sceneGroupLabel[g]}</small>
            <div className="sp-row">
              {workScenes
                .filter((s) => s.group === g)
                .map((s, i, arr) => (
                  <span key={s.id} className="sp-item">
                    <button className={sceneId === s.id ? 'active' : ''} onClick={() => onSelectScene(s.id)}>
                      <b>{s.id}</b> {s.name}
                    </button>
                    {g === 'loop' && i < arr.length - 1 && <i>→</i>}
                  </span>
                ))}
            </div>
          </div>
        ))}
      </div>

      <div className="scene-head">
        <h3>
          <span className="sid">{scene.id}</span>
          {scene.name}
        </h3>
        <p>{scene.desc}</p>
        <p className="t-rel">
          関わるシステム要求：
          {scene.states.map((t) => (
            <span key={t} className="chip t" title={targetStates.find((x) => x.id === t)?.name}>
              {t}
            </span>
          ))}
          {scene.notes.T1 && (
            <span className="t1-note">
              <b>T1 との関係：</b>
              {scene.notes.T1}
            </span>
          )}
        </p>
      </div>

      <div className="causal-layout">
        <div className="scroll-x">
          <SceneDiagram scene={scene} selObj={selObj} onSelectObject={onSelectObject} />
          <div className="legend-row small">
            {kindOrder.map((k) => (
              <span key={k}>
                <i className={`kind-dot k-${k}`} />
                {kindLabel[k]}
              </span>
            ))}
            <span className="sep">｜</span>
            <span>枠：太線＝設計対象／細線＝調整可能な隣接／破線＝所与</span>
          </div>
          <div className="legend-row small">
            {FLOW_KINDS.map((k) => (
              <span key={k}>
                <i className={`line-sample fe-${k}`} />
                {flowKindLabel[k]}
              </span>
            ))}
          </div>
        </div>
        <ObjectDetail id={selObj} onSelectScene={onSelectScene} />
      </div>

      <h3 className="mt">やりとりの一覧（{scene.id}）</h3>
      <div className="scroll-x">
        <table className="states flows">
          <thead>
            <tr>
              <th>#</th>
              <th>from</th>
              <th>to</th>
              <th>内容</th>
              <th>種類</th>
              <th>運ぶ変数</th>
            </tr>
          </thead>
          <tbody>
            {scene.flows.map((f, i) => (
              <tr key={i} className={selObj && (f.from === selObj || f.to === selObj) ? 'active' : ''}>
                <td className="num-cell">{i + 1}</td>
                <td>
                  <button className={`obj-chip k-${objectOf(f.from).kind}`} onClick={() => onSelectObject(f.from)}>
                    {objectOf(f.from).short}
                  </button>
                </td>
                <td>
                  <button className={`obj-chip k-${objectOf(f.to).kind}`} onClick={() => onSelectObject(f.to)}>
                    {objectOf(f.to).short}
                  </button>
                </td>
                <td>{f.label}</td>
                <td className="nowrap">
                  <span className={`kind-tag fe-${f.kind}`}>{flowKindLabel[f.kind]}</span>
                </td>
                <td className="nowrap">
                  {f.carries.length === 0 ? (
                    <small className="muted">—</small>
                  ) : (
                    f.carries.map((v) => (
                      <span key={v} className="chip u">
                        {v}
                      </span>
                    ))
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

/* ---------------------------------------------------------------- */
/* 3. オブジェクト × 場面                                               */
/* ---------------------------------------------------------------- */
export function MatrixSection({ step, selObj, onSelectObject, onSelectScene }: CommonProps & { step: number; onSelectScene: (s: WorkSceneId) => void }) {
  return (
    <section className="card">
      <div className="sec-head">
        <div className="step">{step}</div>
        <div>
          <h2>オブジェクト × 業務場面</h2>
          <p className="lead">どのオブジェクトが、どの場面に登場するか。多くの場面に現れるものは、設計の影響が広い。行を選ぶと、上の詳細パネルに反映される。</p>
        </div>
      </div>
      <div className="scroll-x">
        <table className="states matrix omx">
          <thead>
            <tr>
              <th>オブジェクト</th>
              {workScenes.map((s) => (
                <th key={s.id} title={s.name}>
                  <button className="link-btn" onClick={() => onSelectScene(s.id)}>
                    {s.id}
                  </button>
                  <small>{s.name}</small>
                </th>
              ))}
              <th>場面数</th>
            </tr>
          </thead>
          <tbody>
            {kindOrder.flatMap((k) =>
              ctxObjects
                .filter((o) => o.kind === k)
                .map((o, i) => {
                  const sc = scenesOfObject(o.id);
                  return (
                    <tr key={o.id} className={selObj === o.id ? 'active' : ''} onClick={() => onSelectObject(o.id)}>
                      <th className={i === 0 ? 'first-of-kind' : ''}>
                        <span className={`kind-dot k-${o.kind}`} />
                        {o.short}
                        <small className={`z-mark z-${o.zone}`}>{zoneLabel[o.zone].name}</small>
                      </th>
                      {workScenes.map((s) => (
                        <td key={s.id}>{sc.includes(s.id) ? <span className="mk on">●</span> : <span className="mk">·</span>}</td>
                      ))}
                      <td>
                        <b>{sc.length}</b>
                      </td>
                    </tr>
                  );
                }),
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}

/* ---------------------------------------------------------------- */
/* 4. モデルの変数との紐づけ                                             */
/* ---------------------------------------------------------------- */
const variableRows = [
  ...controls.map((u) => ({ id: u.id as string, name: u.name, group: '操作量' })),
  ...logicalInterfaces.map((i) => ({ id: i.id as string, name: `${i.pair[0]}×${i.pair[1]} インターフェース：${i.design}`, group: 'インターフェース' })),
];

export function VariableSection({ step, selObj, onSelectObject, onSelectScene }: CommonProps & { step: number; onSelectScene: (s: WorkSceneId) => void }) {
  return (
    <section className="card">
      <div className="sec-head">
        <div className="step">{step}</div>
        <div>
          <h2>モデルの変数との紐づけ：誰・何が、その変数を運ぶのか</h2>
          <p className="lead">
            因果ループ図やシミュレーションの変数（操作量 u、インターフェース IF）は、現実では、周囲のオブジェクトが運んでいる。変数を動かすには、どのオブジェクトに手を入れる必要があるかが分かる。太字は設計対象、点線は所与。
          </p>
        </div>
      </div>
      <div className="scroll-x">
        <table className="states varlink">
          <thead>
            <tr>
              <th>変数</th>
              <th>運ぶオブジェクト</th>
              <th>この変数が動く場面</th>
            </tr>
          </thead>
          <tbody>
            {variableRows.map((v) => (
              <tr key={v.id}>
                <th>
                  <span className="sid u">{v.id}</span>
                  <small className="why">{v.name}</small>
                </th>
                <td>
                  {ctxObjects
                    .filter((o) => o.carries.includes(v.id))
                    .map((o) => (
                      <button
                        key={o.id}
                        className={`obj-chip k-${o.kind} z-${o.zone} ${selObj === o.id ? 'sel' : ''}`}
                        onClick={() => onSelectObject(o.id)}
                        title={`${o.name}（${zoneLabel[o.zone].name}）`}
                      >
                        {o.short}
                      </button>
                    ))}
                </td>
                <td className="nowrap">
                  {workScenes
                    .filter((s) => s.flows.some((f) => f.carries.includes(v.id)))
                    .map((s) => (
                      <button key={s.id} className="chip scene-chip" onClick={() => onSelectScene(s.id)} title={s.name}>
                        {s.id}
                      </button>
                    ))}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
