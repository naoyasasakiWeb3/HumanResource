import type { SimConfig, SimResult } from './types';

export interface InterfaceHealth {
  id: string;
  /** 0..1：インターフェースの整合度（1=負の干渉なし） */
  health: number;
  note: string;
}

/** 現在の設計における L×L インターフェースの整合度 */
export function interfaceHealth(c: SimConfig): Record<string, InterfaceHealth> {
  const d = c.design;
  const u3e = c.controls.u3 * (0.3 + 0.7 * d.guardrailClarity) * (1 - 0.6 * d.micromanagement);
  const u1e = c.controls.u1 * (0.35 + 0.65 * d.infoIntegration);
  const gap13 = Math.max(0, u1e - u3e);
  return {
    'IF-13': { id: 'IF-13', health: 1 - gap13, note: `可視化 ${u1e.toFixed(2)} に対し実効裁量 ${u3e.toFixed(2)}` },
    'IF-24': {
      id: 'IF-24',
      health: d.learningEval * (d.kpiCountMode ? 0.5 : 1),
      note: `学習評価 ${d.learningEval.toFixed(2)}${d.kpiCountMode ? '・回数KPIあり' : ''}`,
    },
    'IF-12': { id: 'IF-12', health: d.infoIntegration, note: `情報の業務統合 ${d.infoIntegration.toFixed(2)}` },
    'IF-34': {
      id: 'IF-34',
      health: d.guardrailClarity * (1 - d.micromanagement),
      note: `ガードレール ${d.guardrailClarity.toFixed(2)}・介入 ${d.micromanagement.toFixed(2)}`,
    },
    'IF-23': {
      id: 'IF-23',
      health: Math.sqrt(c.controls.u2 * c.controls.u3),
      note: `トリガー ${c.controls.u2.toFixed(2)}・余白 ${c.controls.u3.toFixed(2)}`,
    },
    'IF-14': {
      id: 'IF-14',
      health: d.kpiCountMode ? (d.selfRepair ? 0.7 : 0.15) : 1,
      note: d.kpiCountMode ? (d.selfRepair ? '回数KPIあり（モニタで補正）' : '回数KPIあり（補正なし）') : '評価指標と可視化指標が一致',
    },
  };
}

export interface Finding {
  level: 'critical' | 'warning' | 'good';
  ref: string;
  title: string;
  detail: string;
}

/** シミュレーション結果からボトルネックと負の干渉を診断する */
export function diagnose(r: SimResult): Finding[] {
  const { config: c, summary: s } = r;
  const d = c.design;
  const last = r.states[r.states.length - 1];
  const f: Finding[] = [];
  const itf = interfaceHealth(c);
  const peakIgn = Math.max(...r.states.map((x) => x.ignitionEnergy));

  if (itf['IF-13'].health < 0.75 && last.helplessness > 0.6) {
    f.push({
      level: 'critical',
      ref: 'IF-13 (L1×L3)',
      title: '課題が見えているのに動けない：学習性無力感',
      detail: `無力感 ${last.helplessness.toFixed(2)}。${itf['IF-13'].note}。可視化と同時に自律実行枠（u3）を直結させる必要がある。`,
    });
  }
  if (d.coercion > 0.2) {
    f.push({
      level: 'critical',
      ref: 'C1 非強制性',
      title: 'トリガーのノルマ化で S8（自律）が抑圧されている',
      detail: `S8 = ${last.x.S8.toFixed(2)}、疲弊 ${last.fatigue.toFixed(2)}。件数は出ても内発的動機がアンダーマイニングされる。`,
    });
  }
  if (d.feedbackLatencyWeeks > 2) {
    f.push({
      level: s.meanActionLast12 > 0.15 ? 'warning' : 'critical',
      ref: 'C2 低遅延 / F3',
      title: `フィードバック遅延 ${d.feedbackLatencyWeeks} 週：学習ループが切れている`,
      detail: '行動と結果の帰属が弱まり、S7（有能感）・S9（貢献）への強化が届かない。週次レビュー・ピア称賛で遅延を短縮する。',
    });
  }
  if (s.maxFormalizationLateHalf > 0.3) {
    f.push({
      level: 'critical',
      ref: 'C3 自己修復性 / IF-14',
      title: '形骸化（グッドハート）が進行している',
      detail: `形骸化 ${s.maxFormalizationLateHalf.toFixed(2)}。フィードバックが「数字合わせ」になり意味を失う。回数KPIの撤廃か形骸化モニタが必要。`,
    });
  }
  if (itf['IF-34'].health < 0.3 && c.controls.u3 > 0.4) {
    f.push({
      level: 'critical',
      ref: 'IF-34 (L3×L4)',
      title: '権限委譲と失敗時介入が矛盾している',
      detail: `信頼 ${last.trust.toFixed(2)}。${itf['IF-34'].note}。ガードレールを明文化し、範囲内の失敗には介入しない。`,
    });
  }
  if (d.learningEval < 0.5 && s.meanActionLast12 > 0.05) {
    f.push({
      level: 'warning',
      ref: 'IF-24 (L2×L4)',
      title: '評価系が減点方式のまま',
      detail: '失敗が罰として扱われ、心理的安全性が行動のたびに削られる。「仮説の質と学習の共有」を評価入力に。',
    });
  }
  const u1Pulses = d.pulses.filter((p) => p.control === 'u1');
  if (u1Pulses.length > 0 && (c.controls.u2 < 0.4 || c.controls.u3 < 0.4)) {
    f.push({
      level: 'critical',
      ref: 'u1 単発入力',
      title: '号令・発信だけで、行動に変換する経路がない',
      detail: `${u1Pulses.map((p) => p.source).join('・')} は u1 を一時的に上げるだけで、u2（摩擦）・u3（裁量）が低いため行動に変換されない。危機感だけが残り、無力感 ${last.helplessness.toFixed(2)} に。`,
    });
  }
  if (itf['IF-12'].health < 0.5 && (c.controls.u1 > 0.3 || u1Pulses.length > 0)) {
    f.push({
      level: 'warning',
      ref: 'IF-12 (L1×L2)',
      title: '情報が業務と別系統で届いている',
      detail: '理念・顧客の声が社内報など別チャネルにあり、日常業務の中で違和感（S1）や貢献（S9）に変換されない。',
    });
  }
  if (peakIgn > 0.2 && s.finalCruiseEnergy < 0.3) {
    f.push({
      level: 'warning',
      ref: '点火→持続',
      title: '点火したエネルギーが持続系へハンドオーバーされていない',
      detail: `点火ピーク ${peakIgn.toFixed(2)} に対し持続エネルギー ${s.finalCruiseEnergy.toFixed(2)}。u2（摩擦）・u3（裁量）・u4（低遅延FB）で行動と強化をつなぐ。`,
    });
  }
  if (last.fatigue > 0.4 && d.coercion <= 0.2) {
    f.push({
      level: 'warning',
      ref: 'S2 危機感',
      title: '危機感の長期化による疲弊',
      detail: `疲弊 ${last.fatigue.toFixed(2)}。危機感（S2）は点火には効くが、裁量が伴わないと萎縮に転じる。`,
    });
  }
  if (s.allPass) {
    f.push({
      level: 'good',
      ref: 'R0 / C1〜C3',
      title: '正の強化ループが自律的に回っている',
      detail: `行動率 ${s.meanActionLast12.toFixed(2)}、持続エネルギー ${s.finalCruiseEnergy.toFixed(2)}。号令なしで「違和感 → 小さく試す → すぐ反応 → 学習として歓迎」が循環している。`,
    });
  }
  return f;
}
