import { controlSceneLinks } from '../model/controls';
import { baselineControls, baselineDesign } from '../model/physical';
import { STATE_THRESHOLD, targetStates } from '../model/scope';
import { attributionOf, trustTargetOf, underminingOf } from './factors';
import { summarizeStates } from './targetStates';
import { scenes } from '../model/scenes';
import type { ControlId, SceneId, SceneRole } from '../model/types';
import type { ConstraintCheck, ControlVector, SimConfig, SimResult, SimState, SimSummary } from './types';

const LINK_WEIGHT = { 2: 0.9, 1: 0.45 } as const;

/** 点火系は速く立ち上がり速く消える。持続系はゆっくり蓄積し減衰しにくい。 */
const SCENE_DYNAMICS: Record<SceneRole, { gain: number; decay: number }> = {
  ignition: { gain: 0.6, decay: 0.35 },
  dual: { gain: 0.35, decay: 0.12 },
  cruise: { gain: 0.15, decay: 0.05 },
};

export const THRESHOLDS = {
  meanAction: 0.3,
  persistence: 0.7,
  coercion: 0.2,
  latency: 2,
  formalization: 0.3,
} as const;

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const noisyOr = (vs: number[]) => 1 - vs.reduce((p, v) => p * (1 - clamp01(v)), 1);
const mean = (vs: number[]) => (vs.length ? vs.reduce((a, b) => a + b, 0) / vs.length : 0);

const IGN_TOTAL = scenes.reduce((s, sc) => s + sc.ignition, 0);
const CRU_TOTAL = scenes.reduce((s, sc) => s + sc.cruise, 0);

export interface InitialState {
  x: Record<SceneId, number>;
  action: number;
  pain: number;
  helplessness: number;
  trust: number;
  formalization: number;
  fatigue: number;
}

const COLD_START: InitialState = {
  x: Object.fromEntries(scenes.map((s) => [s.id, 0.1])) as Record<SceneId, number>,
  action: 0.03,
  pain: 0.7,
  helplessness: 0.3,
  trust: 0.35,
  formalization: 0.1,
  fatigue: 0.1,
};

let baselineSteadyStateCache: InitialState | null = null;

/** 施策を入れる前の「現状システム」が収束している定常状態。全シナリオの初期状態として使う。 */
export function baselineSteadyState(): InitialState {
  if (!baselineSteadyStateCache) {
    const r = simulate({ controls: baselineControls, design: baselineDesign, weeks: 260 }, COLD_START);
    const s = r.states[r.states.length - 1];
    baselineSteadyStateCache = {
      x: { ...s.x },
      action: s.action,
      pain: s.pain,
      helplessness: s.helplessness,
      trust: s.trust,
      formalization: s.formalization,
      fatigue: s.fatigue,
    };
  }
  return baselineSteadyStateCache;
}

/** 単発入力（講話・社内報など）を含めた時点 t の生の操作量 */
export function controlAt(config: SimConfig, t: number): ControlVector {
  const u = { ...config.controls };
  for (const p of config.design.pulses) {
    if (t % Math.max(1, p.interval) === 0) u[p.control] = 1 - (1 - u[p.control]) * (1 - p.amount);
  }
  return u;
}

export function simulate(config: SimConfig, init: InitialState = baselineSteadyState()): SimResult {
  const d = config.design;
  const latency = Math.max(1, Math.round(d.feedbackLatencyWeeks));
  const attribution = attributionOf(d.feedbackLatencyWeeks);

  const x = { ...init.x };
  let action = init.action;
  let pain = init.pain;
  let helplessness = init.helplessness;
  let trust = init.trust;
  let formalization = init.formalization;
  let fatigue = init.fatigue;
  const actionHistory: number[] = [];
  const states: SimState[] = [];

  for (let t = 0; t < config.weeks; t++) {
    const u = controlAt(config, t);

    // ---- L×L インターフェースによる実効操作量 ----
    const u1e = u.u1 * (0.35 + 0.65 * d.infoIntegration); // IF-12：別系統の情報は届かない
    const u2e = u.u2;
    const u3e = u.u3 * (0.3 + 0.7 * d.guardrailClarity) * (1 - 0.6 * d.micromanagement); // IF-34
    const u5e = u.u5 * (1 - 0.5 * d.managerAnswers);

    // ---- 遅延フィードバック：u4 は「実際に行動が起きたとき」にしか作用しない ----
    const pastAction = t - latency >= 0 ? actionHistory[t - latency] : init.action;
    const feedback = clamp01(pastAction * 2 * u.u4 * attribution * (1 - 0.7 * formalization));

    const signal: Record<ControlId, number> = { u1: u1e, u2: u2e, u3: u3e, u4: feedback, u5: u5e };

    // ---- 制御対象 u → 心理的シーン x（相互作用マトリクスを結合係数として使用）----
    const failures = action * 0.5;
    const undermining = underminingOf(d);
    const hack = 1 - 0.6 * formalization;
    const drive = {} as Record<SceneId, number>;
    for (const sc of scenes) {
      const links = controlSceneLinks.filter((l) => l.scene === sc.id);
      drive[sc.id] = noisyOr(links.map((l) => LINK_WEIGHT[l.strength] * signal[l.control]));
    }
    drive.S1 *= clamp01(pain / 0.6);
    if (d.kpiCountMode) drive.S3 = noisyOr([drive.S3, 0.6 * u.u4]);
    for (const id of ['S5', 'S7', 'S8', 'S9'] as SceneId[]) drive[id] *= undermining * hack;
    drive.S8 *= (1 - 0.6 * d.managerAnswers) * (1 - clamp01(2 * failures * d.micromanagement));
    // 点火→持続のハンドオーバー（行動そのものが持続系を育てる）
    drive.S7 = noisyOr([drive.S7, 0.3 * action * hack]);
    drive.S8 = noisyOr([drive.S8, 0.6 * action * u3e * undermining]);
    drive.S10 = noisyOr([drive.S10, 0.5 * action * u5e]);

    for (const sc of scenes) {
      const { gain, decay } = SCENE_DYNAMICS[sc.role];
      x[sc.id] = clamp01(x[sc.id] + gain * drive[sc.id] * (1 - x[sc.id]) - decay * x[sc.id]);
    }

    // ---- 内部状態 → 能動行動 ----
    const ignitionEnergy = scenes.reduce((s, sc) => s + sc.ignition * x[sc.id], 0) / IGN_TOTAL;
    const cruiseEnergy = scenes.reduce((s, sc) => s + sc.cruise * x[sc.id], 0) / CRU_TOTAL;
    const intention = noisyOr([1.5 * ignitionEnergy, 1.6 * cruiseEnergy]);
    const frictionGate = 0.3 + 0.7 * u2e;
    const slackGate = 0.35 + 0.65 * u3e;
    const safetyGate = 0.2 + 0.8 * trust;
    const voluntary =
      intention * frictionGate * slackGate * safetyGate * (1 - 0.8 * helplessness) * (1 - 0.6 * fatigue);
    const forced = 0.35 * d.coercion * u.u2 * (1 - 0.5 * fatigue);
    action = clamp01(action + 0.5 * (voluntary + forced - action));
    actionHistory.push(action);

    // ---- 潜在状態の更新 ----
    pain = clamp01(pain + 0.06 * (1 - pain) - 0.5 * action * pain);

    const capacity = u3e * frictionGate;
    const awareness = noisyOr([x.S1, x.S2, x.S6]);
    helplessness = clamp01(
      helplessness + 0.12 * awareness * (1 - capacity) * (1 - helplessness) - 0.15 * feedback * helplessness - 0.02 * helplessness,
    );

    const trustTarget = trustTargetOf(u5e, d);
    trust = clamp01(
      trust + 0.08 * (trustTarget - trust) - 0.2 * failures * (1 - d.learningEval + d.micromanagement) * trust,
    );

    fatigue = clamp01(
      fatigue + 0.08 * Math.max(0, x.S2 - 0.3) * (1 - 0.6 * capacity) + 0.05 * d.coercion * u.u2 - 0.05 * fatigue,
    );

    const goodhartDrive = (d.kpiCountMode ? 0.1 * u.u4 : 0) + 0.08 * d.coercion * u.u2;
    const repair = d.selfRepair && formalization > 0.15 ? 0.3 * formalization : 0;
    formalization = clamp01(formalization + goodhartDrive * (1 - formalization) - 0.02 * formalization - repair);

    states.push({
      t,
      uEff: signal,
      x: { ...x },
      action,
      feedback,
      ignitionEnergy,
      cruiseEnergy,
      pain,
      helplessness,
      trust,
      formalization,
      fatigue,
      fHealth: {
        F1: u1e,
        F2: u2e * (1 - 0.7 * d.coercion),
        F3: u.u4 * attribution * (1 - formalization),
        F4: trust * (1 - helplessness),
      },
    });
  }

  return { config, states, summary: summarize(config, states) };
}

export function summarize(config: SimConfig, states: SimState[]): SimSummary {
  const last12 = states.slice(-12);
  const meanActionLast12 = mean(last12.map((s) => s.action));
  const peakAction = Math.max(...states.map((s) => s.action), 1e-9);
  const persistence = meanActionLast12 / peakAction;
  const last = states[states.length - 1];
  const lateHalf = states.slice(Math.floor(states.length / 2));
  const maxFormalizationLateHalf = Math.max(...lateHalf.map((s) => s.formalization));
  const d = config.design;
  const stateIndicators = summarizeStates(states, config);
  const stateChecks: ConstraintCheck[] = targetStates.map((t) => ({
    id: t.id,
    name: t.name,
    pass: stateIndicators[t.id] >= STATE_THRESHOLD,
    value: `指標 ${stateIndicators[t.id].toFixed(2)}`,
    threshold: `≥ ${STATE_THRESHOLD}`,
  }));

  const checks: ConstraintCheck[] = [
    {
      id: 'R0',
      name: '自律的な課題発見・仮説検証の維持',
      pass: meanActionLast12 >= THRESHOLDS.meanAction && persistence >= THRESHOLDS.persistence,
      value: `行動率 ${meanActionLast12.toFixed(2)} / ピーク比 ${persistence.toFixed(2)}`,
      threshold: `≥ ${THRESHOLDS.meanAction} / ≥ ${THRESHOLDS.persistence}`,
    },
    {
      id: 'C1',
      name: '非強制性',
      pass: d.coercion <= THRESHOLDS.coercion,
      value: `強制度 ${d.coercion.toFixed(2)}`,
      threshold: `≤ ${THRESHOLDS.coercion}`,
    },
    {
      id: 'C2',
      name: '低遅延',
      pass: d.feedbackLatencyWeeks <= THRESHOLDS.latency,
      value: `遅延 ${d.feedbackLatencyWeeks} 週`,
      threshold: `≤ ${THRESHOLDS.latency} 週`,
    },
    {
      id: 'C3',
      name: '自己修復性',
      pass: maxFormalizationLateHalf <= THRESHOLDS.formalization,
      value: `形骸化 最大 ${maxFormalizationLateHalf.toFixed(2)}`,
      threshold: `≤ ${THRESHOLDS.formalization}`,
    },
  ];

  return {
    meanActionLast12,
    peakAction,
    persistence,
    finalIgnitionEnergy: last.ignitionEnergy,
    finalCruiseEnergy: last.cruiseEnergy,
    finalHelplessness: last.helplessness,
    finalTrust: last.trust,
    maxFormalizationLateHalf,
    checks,
    stateChecks,
    stateIndicators,
    allPass: checks.every((c) => c.pass) && stateChecks.every((c) => c.pass),
  };
}
