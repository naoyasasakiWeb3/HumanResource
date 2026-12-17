import { useMemo } from 'react';
import { controls } from '../model/controls';
import { physicalElements, physicalKindLabel, type PhysicalKind } from '../model/physical';
import { functions, requirements } from '../model/rflp';
import { scenes } from '../model/scenes';
import type { ControlId } from '../model/types';
import { diagnose } from '../sim/diagnose';
import { simulate, THRESHOLDS } from '../sim/engine';
import { scenarioConfig, scenarios } from '../sim/scenarios';
import { sensitivity } from '../sim/sensitivity';
import type { DesignParams, SimConfig, SimResult } from '../sim/types';
import type { AppState } from './App';
import { Bar, Heatmap, LineChart } from './charts';

interface Props {
  state: AppState;
  result: SimResult;
  setMeasures: (ids: string[], scenarioId?: string | null) => void;
  setConfig: (c: SimConfig) => void;
}

const KINDS: PhysicalKind[] = ['mvp', 'conventional', 'antipattern'];

type NumParam = 'feedbackLatencyWeeks' | 'coercion' | 'guardrailClarity' | 'micromanagement' | 'learningEval' | 'infoIntegration' | 'managerAnswers';
const DESIGN_SLIDERS: { key: NumParam; label: string; min: number; max: number; step: number; ref: string; worse: 'high' | 'low' }[] = [
  { key: 'feedbackLatencyWeeks', label: 'フィードバック遅延（週）', min: 1, max: 26, step: 1, ref: 'C2', worse: 'high' },
  { key: 'coercion', label: 'ノルマ化・強制度', min: 0, max: 1, step: 0.05, ref: 'C1', worse: 'high' },
  { key: 'infoIntegration', label: '情報の業務統合', min: 0, max: 1, step: 0.05, ref: 'IF-12', worse: 'low' },
  { key: 'learningEval', label: '学習ベース評価', min: 0, max: 1, step: 0.05, ref: 'IF-24', worse: 'low' },
  { key: 'guardrailClarity', label: 'ガードレール明文化', min: 0, max: 1, step: 0.05, ref: 'IF-34', worse: 'low' },
  { key: 'micromanagement', label: '失敗時の上長介入', min: 0, max: 1, step: 0.05, ref: 'IF-34', worse: 'high' },
  { key: 'managerAnswers', label: '上長が正解を出す度合い', min: 0, max: 1, step: 0.05, ref: 'u5', worse: 'high' },
];

const baselineResult = simulate(scenarioConfig(scenarios[0]));
const statusOfReq = (id: string) => requirements.find((r) => r.id === id)?.status;

export function SimView({ state, result, setMeasures, setConfig }: Props) {
  const { config } = state;
  const states = result.states;
  const s = result.summary;
  const last = states[states.length - 1];
  const findings = useMemo(() => diagnose(result), [result]);
  const levers = useMemo(() => sensitivity(config), [config]);
  const comparison = useMemo(() => scenarios.map((sc) => ({ sc, r: simulate(scenarioConfig(sc)) })), []);
  const pulseWeeks = useMemo(
    () => [...new Set(config.design.pulses.flatMap((p) => states.filter((st) => st.t % p.interval === 0).map((st) => st.t)))],
    [config, states],
  );

  const toggle = (id: string) =>
    setMeasures(state.measures.includes(id) ? state.measures.filter((m) => m !== id) : [...state.measures, id]);
  const setControl = (id: ControlId, v: number) => setConfig({ ...config, controls: { ...config.controls, [id]: v } });
  const setDesign = <K extends keyof DesignParams>(k: K, v: DesignParams[K]) => setConfig({ ...config, design: { ...config.design, [k]: v } });
  const maxLever = Math.max(0.01, ...levers.map((l) => Math.abs(l.delta)));
  const activeScenario = scenarios.find((x) => x.id === state.scenarioId);

  return (
    <div className="sim">
      <aside className="sim-left">
        <section className="card">
          <h3>シナリオ（施策セット）</h3>
          <div className="scenario-list">
            {scenarios.map((sc) => (
              <button key={sc.id} className={state.scenarioId === sc.id ? 'active' : ''} onClick={() => setMeasures(sc.measures, sc.id)}>
                {sc.name}
              </button>
            ))}
          </div>
          {activeScenario && <p className="hypothesis">仮説：{activeScenario.hypothesis}</p>}
        </section>

        <section className="card">
          <h3>P 層：施策カタログ</h3>
          {KINDS.map((k) => (
            <div key={k} className={`measure-group mg-${k}`}>
              <h4>{physicalKindLabel[k]}</h4>
              {physicalElements
                .filter((p) => p.kind === k)
                .map((p) => (
                  <label key={p.id} className="measure" title={p.description}>
                    <input type="checkbox" checked={state.measures.includes(p.id)} onChange={() => toggle(p.id)} />
                    <span>
                      {p.name}
                      <small>{p.realizes.join('/')}</small>
                    </span>
                  </label>
                ))}
            </div>
          ))}
        </section>

        <section className="card">
          <h3>操作量 u と L×L インターフェース {state.custom && <span className="tag">カスタム</span>}</h3>
          <p className="muted small">施策から自動計算された値。直接動かすとカスタム設定になります。</p>
          {controls.map((u) => (
            <div key={u.id} className="slider">
              <label>
                {u.id} {u.name}
                <b>{config.controls[u.id].toFixed(2)}</b>
              </label>
              <input type="range" min={0} max={1} step={0.01} value={config.controls[u.id]} onChange={(e) => setControl(u.id, +e.target.value)} />
            </div>
          ))}
          <hr />
          {DESIGN_SLIDERS.map((d) => (
            <div key={d.key} className="slider">
              <label>
                {d.label} <small className="ref">{d.ref}</small>
                <b>{config.design[d.key]}</b>
              </label>
              <input
                type="range"
                min={d.min}
                max={d.max}
                step={d.step}
                value={config.design[d.key]}
                onChange={(e) => setDesign(d.key, +e.target.value)}
              />
            </div>
          ))}
          <label className="toggle">
            <input type="checkbox" checked={config.design.kpiCountMode} onChange={(e) => setDesign('kpiCountMode', e.target.checked)} />
            実験回数をKPI化 <small className="ref">IF-24</small>
          </label>
          <label className="toggle">
            <input type="checkbox" checked={config.design.selfRepair} onChange={(e) => setDesign('selfRepair', e.target.checked)} />
            形骸化モニタ（自己修復） <small className="ref">C3</small>
          </label>
          {config.design.pulses.length > 0 && (
            <p className="muted small">
              単発入力：{config.design.pulses.map((p) => `${p.source}（${p.control} +${p.amount}／${p.interval}週ごと）`).join('、')}
            </p>
          )}
        </section>
      </aside>

      <div className="sim-main">
        <section className="checks">
          {s.checks.map((c) => (
            <div key={c.id} className={`check card ${c.pass ? 'ok' : 'ng'} ${statusOfReq(c.id) ? 'prov' : ''}`}>
              <div className="check-head">
                <b>{c.id}</b> {c.name}
                {statusOfReq(c.id) && <em className="prov-tag-html">{statusOfReq(c.id) === 'on-hold' ? '評価手法は保留' : '暫定'}</em>}
                <span>{c.pass ? '充足' : '未達'}</span>
              </div>
              <div className="check-val">{c.value}</div>
              <small>基準 {c.threshold}</small>
            </div>
          ))}
        </section>

        <section className="card state-checks">
          <h3>システム要求 T の検証（環境側の指標・直近12週平均）</h3>
          <div className="state-check-row">
            {s.stateChecks.map((c) => (
              <div key={c.id} className={`state-check ${c.pass ? 'ok' : 'ng'}`} title={c.name}>
                <b>{c.id}</b>
                <span>{c.pass ? '✓' : '✗'}</span>
                <small>{c.value}</small>
                <small className="muted">{c.name}</small>
              </div>
            ))}
          </div>
          <p className="muted small">基準 {s.stateChecks[0].threshold}（仮置き）。T を満たしても R0 に届かなければ、T の選び方が不十分と判断します（「目的とスコープ」タブの 7）。</p>
        </section>

        <section className="kpis">
          {[
            { label: '能動行動率（直近12週）', v: s.meanActionLast12, base: baselineResult.summary.meanActionLast12 },
            { label: '持続エネルギー', v: s.finalCruiseEnergy, base: baselineResult.summary.finalCruiseEnergy },
            { label: '学習性無力感', v: s.finalHelplessness, base: baselineResult.summary.finalHelplessness, inverse: true },
            { label: '心理的安全性', v: s.finalTrust, base: baselineResult.summary.finalTrust },
            { label: '形骸化（後半最大）', v: s.maxFormalizationLateHalf, base: baselineResult.summary.maxFormalizationLateHalf, inverse: true },
          ].map((k) => {
            const diff = k.v - k.base;
            const good = k.inverse ? diff < -0.005 : diff > 0.005;
            const bad = k.inverse ? diff > 0.005 : diff < -0.005;
            return (
              <div key={k.label} className="kpi card">
                <small>{k.label}</small>
                <b>{k.v.toFixed(2)}</b>
                <span className={good ? 'ok-text' : bad ? 'ng-text' : 'muted'}>
                  現状比 {diff >= 0 ? '+' : ''}
                  {diff.toFixed(2)}
                </span>
              </div>
            );
          })}
        </section>

        <section className="card">
          <h3>診断：どこで詰まっているか</h3>
          {findings.length === 0 && <p className="muted">特筆すべき負の干渉は検出されていません。</p>}
          <ul className="findings">
            {findings.map((f) => (
              <li key={f.title} className={`finding f-${f.level}`}>
                <span className="ref">{f.ref}</span>
                <b>{f.title}</b>
                <p>{f.detail}</p>
              </li>
            ))}
          </ul>
        </section>

        <div className="chart-grid">
          <section className="card">
            <h3>能動行動率</h3>
            <LineChart
              yMax={0.6}
              threshold={{ y: THRESHOLDS.meanAction, label: `R0 基準 ${THRESHOLDS.meanAction}` }}
              markers={pulseWeeks}
              series={[
                { label: '現在の設計', color: '#2f6fdb', values: states.map((x) => x.action) },
                { label: '現状（施策なし）', color: '#888', values: baselineResult.states.map((x) => x.action), dashed: true },
              ]}
            />
          </section>
          <section className="card">
            <h3>点火 → 持続のハンドオーバー</h3>
            <LineChart
              yMax={0.8}
              markers={pulseWeeks}
              series={[
                { label: '点火エネルギー', color: '#e08a1e', values: states.map((x) => x.ignitionEnergy) },
                { label: '持続エネルギー', color: '#2f8f5b', values: states.map((x) => x.cruiseEnergy) },
                { label: 'フィードバック', color: '#8a6bd1', values: states.map((x) => x.feedback), dashed: true },
              ]}
            />
          </section>
          <section className="card">
            <h3>潜在状態（ダンパー／阻害要因）</h3>
            <LineChart
              series={[
                { label: '心理的安全性', color: '#2f8f5b', values: states.map((x) => x.trust) },
                { label: '学習性無力感', color: '#d64545', values: states.map((x) => x.helplessness) },
                { label: '形骸化', color: '#b5651d', values: states.map((x) => x.formalization) },
                { label: '疲弊', color: '#777', values: states.map((x) => x.fatigue) },
                { label: '違和感ストック', color: '#e0b31e', values: states.map((x) => x.pain), dashed: true },
              ]}
            />
          </section>
          <section className="card">
            <h3>心理的シーンの活性（52週）</h3>
            <Heatmap
              rows={scenes.map((sc) => ({ label: `${sc.id} ${sc.name}`, values: states.map((x) => x.x[sc.id]), tag: sc.role }))}
            />
          </section>
        </div>

        <div className="chart-grid">
          <section className="card">
            <h3>機能（F層）の健全度（52週後）</h3>
            {functions.map((f) => (
              <div key={f.id} className="hbar">
                <span>
                  {f.id} {f.name}
                </span>
                <Bar value={last.fHealth[f.id]} color="#2f6fdb" />
                <b>{last.fHealth[f.id].toFixed(2)}</b>
              </div>
            ))}
            <p className="muted small">4機能は連続したサイクル。どれか1つが低いと、そこがループのボトルネックになる。</p>
          </section>
          <section className="card">
            <h3>次に効くレバー（感度分析）</h3>
            <p className="muted small">各レバーを単独で動かしたときの能動行動率（直近12週）の変化。</p>
            {levers.slice(0, 8).map((l) => (
              <div key={l.lever.id} className="hbar">
                <span>
                  {l.lever.label} <small className="ref">{l.lever.relates}</small>
                </span>
                <Bar value={l.delta} max={maxLever} color="#2f8f5b" negative={l.delta < 0} />
                <b>
                  {l.delta >= 0 ? '+' : ''}
                  {l.delta.toFixed(3)}
                </b>
              </div>
            ))}
            {maxLever < 0.02 && (
              <p className="warn-text small">
                どのレバーも単独ではほぼ効かない状態です。行動は「意図 × 摩擦 × 余白 × 安全性」の積で決まるため、複数の制御対象を同時に整える必要があります。
              </p>
            )}
          </section>
        </div>

        <section className="card">
          <h3>シナリオ比較</h3>
          <div className="scroll-x">
            <table className="compare">
              <thead>
                <tr>
                  <th>シナリオ</th>
                  <th>行動率</th>
                  <th>持続性</th>
                  <th>持続E</th>
                  <th>無力感</th>
                  <th>安全性</th>
                  <th>形骸化</th>
                  <th>R0</th>
                  <th>T</th>
                  <th>C1</th>
                  <th>C2</th>
                  <th>C3</th>
                </tr>
              </thead>
              <tbody>
                {comparison.map(({ sc, r }) => (
                  <tr key={sc.id} className={state.scenarioId === sc.id ? 'active' : ''} onClick={() => setMeasures(sc.measures, sc.id)}>
                    <td>{sc.name}</td>
                    <td className="num">{r.summary.meanActionLast12.toFixed(2)}</td>
                    <td className="num">{r.summary.persistence.toFixed(2)}</td>
                    <td className="num">{r.summary.finalCruiseEnergy.toFixed(2)}</td>
                    <td className="num">{r.summary.finalHelplessness.toFixed(2)}</td>
                    <td className="num">{r.summary.finalTrust.toFixed(2)}</td>
                    <td className="num">{r.summary.maxFormalizationLateHalf.toFixed(2)}</td>
                    {[...r.summary.checks.slice(0, 1), null, ...r.summary.checks.slice(1)].map((c) =>
                      c ? (
                        <td key={c.id} className={c.pass ? 'ok-text' : 'ng-text'}>
                          {c.pass ? '✓' : '✗'}
                        </td>
                      ) : (
                        <td key="T" className={r.summary.stateChecks.every((x) => x.pass) ? 'ok-text' : 'ng-text'}>
                          {r.summary.stateChecks.filter((x) => x.pass).length}/{r.summary.stateChecks.length}
                        </td>
                      ),
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}
