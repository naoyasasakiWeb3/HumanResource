import { controls } from '../model/controls';
import type { ControlId } from '../model/types';
import { simulate } from './engine';
import type { DesignParams, SimConfig } from './types';

export interface Lever {
  id: string;
  label: string;
  /** 対応するインターフェース／制御対象 */
  relates: string;
  apply: (c: SimConfig) => SimConfig | null;
}

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

const withControl = (id: ControlId, delta: number) => (c: SimConfig) =>
  c.controls[id] >= 0.999 ? null : { ...c, controls: { ...c.controls, [id]: clamp01(c.controls[id] + delta) } };

const withDesign = <K extends keyof DesignParams>(key: K, f: (v: DesignParams[K]) => DesignParams[K]) => (c: SimConfig) => {
  const next = f(c.design[key]);
  return next === c.design[key] ? null : { ...c, design: { ...c.design, [key]: next } };
};

export const levers: Lever[] = [
  ...controls.map<Lever>((u) => ({
    id: u.id,
    label: `${u.id} ${u.name} +0.2`,
    relates: u.logical.join('/'),
    apply: withControl(u.id, 0.2),
  })),
  { id: 'latency', label: 'フィードバック遅延 → 1週', relates: 'C2 / F3', apply: withDesign('feedbackLatencyWeeks', () => 1) },
  { id: 'coercion', label: 'ノルマ化を撤廃', relates: 'C1', apply: withDesign('coercion', () => 0) },
  { id: 'kpi', label: '回数KPIを撤廃', relates: 'IF-24 / IF-14', apply: withDesign('kpiCountMode', () => false) },
  { id: 'learningEval', label: '学習ベース評価 +0.3', relates: 'IF-24', apply: withDesign('learningEval', (v) => clamp01(v + 0.3)) },
  { id: 'infoIntegration', label: '情報の業務統合 +0.3', relates: 'IF-12', apply: withDesign('infoIntegration', (v) => clamp01(v + 0.3)) },
  { id: 'guardrail', label: 'ガードレール明文化 +0.3', relates: 'IF-34', apply: withDesign('guardrailClarity', (v) => clamp01(v + 0.3)) },
  { id: 'micromanagement', label: '失敗時介入 −0.3', relates: 'IF-34', apply: withDesign('micromanagement', (v) => clamp01(v - 0.3)) },
  { id: 'managerAnswers', label: '上長の正解提示 −0.3', relates: 'u5', apply: withDesign('managerAnswers', (v) => clamp01(v - 0.3)) },
  { id: 'selfRepair', label: '形骸化モニタを導入', relates: 'C3', apply: withDesign('selfRepair', () => true) },
];

export interface LeverEffect {
  lever: Lever;
  delta: number;
}

/** 各レバーを単独で動かしたときの「直近12週の能動行動率」の変化量（ボトルネック探索） */
export function sensitivity(config: SimConfig): LeverEffect[] {
  const base = simulate(config).summary.meanActionLast12;
  return levers
    .map((lever) => {
      const next = lever.apply(config);
      return next ? { lever, delta: simulate(next).summary.meanActionLast12 - base } : null;
    })
    .filter((e): e is LeverEffect => e !== null)
    .sort((a, b) => b.delta - a.delta);
}
