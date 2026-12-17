import type { StateId } from '../model/types';
import { attributionOf, trustTargetOf, underminingOf } from './factors';
import type { SimConfig, SimState } from './types';

const mean = (vs: number[]) => (vs.length ? vs.reduce((a, b) => a + b, 0) / vs.length : 0);

/**
 * システム要求 T1〜T5 の検証指標（0..1）。
 * 「人が体験している環境の状態」を、環境側の量（実効操作量・設計パラメータ）から求める。
 * 感情状態 S（人の内部状態）は一切参照しない。S は、T が有効かを確かめる観測対象である。
 *
 * 操作量 u は「組織が提供するもの」、ここでの指標は「届いて体験されるもの」（uEff）。
 */
export function stateIndicators(s: SimState, config: SimConfig): Record<StateId, number> {
  const d = config.design;
  return {
    // T1：情報が日常業務の中に届いている（別系統の情報は届かない：IF-12）
    T1: s.uEff.u1,
    // T2：承認の手間が低く、使える余白がある
    T2: s.uEff.u3 * (0.3 + 0.7 * s.uEff.u2),
    // T3：自分で決められる（ノルマ化・正解提示・失敗時介入のいずれもない）
    T3: s.uEff.u3 * underminingOf(d) * (1 - 0.6 * d.managerAnswers),
    // T4：結果が遅延なく、形骸化せずに返る
    T4: config.controls.u4 * attributionOf(d.feedbackLatencyWeeks) * (1 - 0.7 * s.formalization),
    // T5：失敗が罰にならず、対話できる関係がある（環境が与える心理的安全性）
    T5: trustTargetOf(s.uEff.u5, d),
  };
}

export const STATE_IDS: StateId[] = ['T1', 'T2', 'T3', 'T4', 'T5'];

/** 直近12週の平均（R0 の判定と同じ窓） */
export function summarizeStates(states: SimState[], config: SimConfig): Record<StateId, number> {
  const last = states.slice(-12).map((s) => stateIndicators(s, config));
  return Object.fromEntries(STATE_IDS.map((id) => [id, mean(last.map((v) => v[id]))])) as Record<StateId, number>;
}
