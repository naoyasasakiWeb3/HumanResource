import type { SimConfig, SimState } from './types';

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

export interface LoopActivity {
  /** 0..1：ループが現在どれだけ強く回っているか */
  strength: number;
  /** R5 のように逆回転（悪循環）として作用しているか */
  reversed?: boolean;
}

/** シミュレーションの状態から各因果ループの活性度を推定する */
export function loopActivity(s: SimState, config: SimConfig): Record<string, LoopActivity> {
  const d = config.design;
  const failures = s.action * 0.5;
  const vicious = s.helplessness > 0.5 && s.feedback < 0.15;
  return {
    R1: { strength: clamp01(1.6 * s.feedback * s.x.S7) },
    R2: { strength: clamp01(2.5 * s.action * s.x.S8) },
    R3: { strength: clamp01(1.6 * s.feedback * s.x.S9) },
    R4: { strength: clamp01(2.5 * s.action * s.x.S10) },
    R5: vicious
      ? { strength: clamp01(s.helplessness * (1 - s.feedback)), reversed: true }
      : { strength: clamp01(1.4 * s.feedback * (1 - s.helplessness)) },
    B1: { strength: clamp01(2 * s.action * (1 - s.pain)) },
    B2: { strength: clamp01(4 * failures * (1 - d.learningEval + d.micromanagement) * (1 - s.trust)) },
    B3: { strength: clamp01(4 * failures * d.micromanagement) },
    B4: { strength: d.selfRepair ? clamp01(3 * s.formalization) : 0 },
  };
}

/** ノード値（CLD 上での表示用、0..1） */
export function nodeValues(s: SimState, config: SimConfig): Record<string, number> {
  return {
    u1: config.controls.u1,
    u2: config.controls.u2,
    u3: config.controls.u3,
    u4: config.controls.u4,
    u5: config.controls.u5,
    pain: s.pain,
    S1: s.x.S1,
    S2: s.x.S2,
    fatigue: s.fatigue,
    trust: s.trust,
    H: s.helplessness,
    A: clamp01(s.action / 0.5),
    fail: clamp01(s.action),
    FB: s.feedback,
    G: s.formalization,
    repair: config.design.selfRepair ? 1 : 0,
    S7: s.x.S7,
    S8: s.x.S8,
    S9: s.x.S9,
    S10: s.x.S10,
  };
}
