import type { DesignParams } from './types';

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

/** 遅延が長いほど「どの行動の結果か」の帰属が弱まる（信用割当の減衰）。エンジンと要求指標で共有する。 */
export const attributionOf = (feedbackLatencyWeeks: number) => {
  const latency = Math.max(1, Math.round(feedbackLatencyWeeks));
  return Math.exp(-(latency - 1) / 6);
};

/** 動機づけを損なう度合いの補数（ノルマ化＝アンダーマイニング） */
export const underminingOf = (d: DesignParams) => 1 - 0.8 * d.coercion;

/** 環境が与える心理的安全性の目標水準（実際の信頼は、これに向かって遅れて動く） */
export const trustTargetOf = (u5Effective: number, d: DesignParams) =>
  clamp01(0.2 + 0.3 * u5Effective + 0.2 * d.guardrailClarity + 0.3 * d.learningEval - 0.3 * d.micromanagement);
