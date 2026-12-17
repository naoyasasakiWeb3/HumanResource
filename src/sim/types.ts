import type { ControlId, SceneId, StateId } from '../model/types';

export type ControlVector = Record<ControlId, number>;

export interface Pulse {
  control: ControlId;
  amount: number;
  /** 何週ごとに1回入力されるか（講話・社内報など単発型の入力） */
  interval: number;
  source: string;
}

/** インターフェース設計の良否を表すパラメータ（L×L の整合性） */
export interface DesignParams {
  /** 行動からフィードバックが届くまでの遅延（週） */
  feedbackLatencyWeeks: number;
  /** トリガーのノルマ化・義務化の度合い 0..1（C1 非強制性に反する） */
  coercion: number;
  /** 実験の「回数」を KPI 化しているか（グッドハートの温床） */
  kpiCountMode: boolean;
  /** 失敗許容範囲（ガードレール）の明文化度 0..1 */
  guardrailClarity: number;
  /** 失敗時に上長が強制介入する度合い 0..1 */
  micromanagement: number;
  /** 評価入力が「学習の質」に基づく度合い 0..1（0=減点方式） */
  learningEval: number;
  /** 顧客の声・指標が日常業務ツールに統合されている度合い 0..1（0=社内報など別系統） */
  infoIntegration: number;
  /** 上長が「正解」を出す度合い 0..1 */
  managerAnswers: number;
  /** 形骸化の検知・補正機構の有無（C3） */
  selfRepair: boolean;
  /** 単発型の入力 */
  pulses: Pulse[];
}

export interface SimConfig {
  controls: ControlVector;
  design: DesignParams;
  weeks: number;
}

export interface SimState {
  t: number;
  /** 各施策適用後の時点 t における実効操作量 */
  uEff: ControlVector;
  x: Record<SceneId, number>;
  /** 能動行動率（0..1、組織平均の正規化値） */
  action: number;
  /** 本人に届いたフィードバック強度 */
  feedback: number;
  ignitionEnergy: number;
  cruiseEnergy: number;
  /** 未解消の違和感ストック */
  pain: number;
  /** 学習性無力感 */
  helplessness: number;
  /** 心理的安全性・信頼 */
  trust: number;
  /** 形骸化（グッドハート）度 */
  formalization: number;
  /** 疲弊 */
  fatigue: number;
  /** 機能（F1..F4）の健全度 */
  fHealth: { F1: number; F2: number; F3: number; F4: number };
}

export interface ConstraintCheck {
  id: string;
  name: string;
  pass: boolean;
  value: string;
  threshold: string;
}

export interface SimSummary {
  meanActionLast12: number;
  peakAction: number;
  persistence: number;
  finalIgnitionEnergy: number;
  finalCruiseEnergy: number;
  finalHelplessness: number;
  finalTrust: number;
  maxFormalizationLateHalf: number;
  /** R0（妥当性確認）と制約 C1〜C3 */
  checks: ConstraintCheck[];
  /** システム要求 T1〜T5 の検証（環境側の指標。S は参照しない） */
  stateChecks: ConstraintCheck[];
  /** 直近12週平均の検証指標 */
  stateIndicators: Record<StateId, number>;
  /** R0・T・C のすべてが充足 */
  allPass: boolean;
}

export interface SimResult {
  config: SimConfig;
  states: SimState[];
  summary: SimSummary;
}
