import type { StateId } from '../model/types';
import { attributionOf, trustTargetOf, underminingOf } from './factors';
import type { SimConfig, SimState } from './types';

const mean = (vs: number[]) => (vs.length ? vs.reduce((a, b) => a + b, 0) / vs.length : 0);

/**
 * システム要求 T1〜T8 の検証指標（0..1）。
 * 「人が体験している環境の状態」を、環境側の量（実効操作量・設計パラメータ）から求める。
 * 感情状態 S（人の内部状態）は一切参照しない。S は、T が有効かを確かめる観測対象である。
 *
 * 操作量 u は「組織が提供するもの」、ここでの指標は「届いて体験されるもの」（uEff）。
 * T6・T7・T8 の係数は仮置き（設計判断）。危機訴求の常態化は、環境側の変数がまだないため T7 に入っていない。
 * T8 の振り返りの余白（実効 u3）は、T2・T7 の葉への依存として扱い、T8 の指標には入れていない。
 */
export function stateIndicators(s: SimState, config: SimConfig): Record<StateId, number> {
  const d = config.design;
  const reach = s.uEff.u2 * (1 - 0.5 * d.managerAnswers);
  const progression = config.controls.u4 * attributionOf(d.feedbackLatencyWeeks) * (0.4 + 0.6 * d.learningEval);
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
    // T6：直し方に手が届き（正解で飛ばされない）、結果が返って難易度を上げられる
    T6: reach * (0.45 + 0.55 * progression),
    // T7：余白があり、ノルマで追い込まれていない（危機訴求の常態化は未計上）
    T7: (1 - d.coercion) * (0.35 + 0.65 * s.uEff.u3),
    // T8：結果が帰属できる形で返り（手がかり）、次の一手が問いで返される。振り返りが作業にならず（C3）、義務にならない（C1）
    T8: progression * (0.4 + 0.6 * s.uEff.u5) * (1 - 0.5 * d.managerAnswers) * (1 - 0.5 * s.formalization) * underminingOf(d),
  };
}

export const STATE_IDS: StateId[] = ['T1', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'T8'];

/** 直近12週の平均（R0 の判定と同じ窓） */
export function summarizeStates(states: SimState[], config: SimConfig): Record<StateId, number> {
  const last = states.slice(-12).map((s) => stateIndicators(s, config));
  return Object.fromEntries(STATE_IDS.map((id) => [id, mean(last.map((v) => v[id]))])) as Record<StateId, number>;
}
