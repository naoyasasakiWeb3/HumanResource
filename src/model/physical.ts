import type { ControlVector, DesignParams, Pulse } from '../sim/types';
import type { LogicalId } from './types';

type ScalarParam = Exclude<keyof DesignParams, 'pulses'>;

export interface DesignEffect {
  param: ScalarParam;
  /** set: 上書き / min・max: 現在値との比較で採用 */
  op: 'set' | 'min' | 'max';
  value: number | boolean;
}

export type PhysicalKind = 'mvp' | 'conventional' | 'antipattern';

export interface PhysicalElement {
  id: string;
  name: string;
  kind: PhysicalKind;
  description: string;
  realizes: LogicalId[];
  /** 常時入力される操作量への寄与（noisy-OR で合成） */
  controlEffects: Partial<ControlVector>;
  design: DesignEffect[];
  pulses?: Omit<Pulse, 'source'>[];
}

export const physicalKindLabel: Record<PhysicalKind, string> = {
  mvp: 'MVP（マイクロ実験・高速循環）',
  conventional: '従来型施策',
  antipattern: 'アンチパターン',
};

/** 施策を何も入れていない「典型的な現状」：半期・減点評価、別系統の情報、高い介入 */
export const baselineControls: ControlVector = { u1: 0.15, u2: 0.15, u3: 0.1, u4: 0.2, u5: 0.25 };

export const baselineDesign: DesignParams = {
  feedbackLatencyWeeks: 26,
  coercion: 0,
  kpiCountMode: false,
  guardrailClarity: 0.2,
  micromanagement: 0.6,
  learningEval: 0.1,
  infoIntegration: 0.1,
  managerAnswers: 0.7,
  selfRepair: false,
  pulses: [],
};

export const physicalElements: PhysicalElement[] = [
  // ---- MVP：マイクロ実験・高速循環システム ----
  {
    id: 'P11',
    name: '3行実験宣言テンプレート',
    kind: 'mvp',
    description: '業務チャット・タスク管理上に「違和感・仮説・次の一手」の3行だけで実験を宣言できる軽量テンプレートを配置する。',
    realizes: ['L2'],
    controlEffects: { u2: 0.8 },
    design: [],
  },
  {
    id: 'P12',
    name: '10%実験枠（事前承認不要）',
    kind: 'mvp',
    description: '稼働の10%と少額の裁量予算を「事前承認不要の改善・実験枠」として制度化し、カレンダー上で保護する。',
    realizes: ['L3', 'L2'],
    controlEffects: { u3: 0.75 },
    design: [],
  },
  {
    id: 'P13',
    name: 'ガードレールの明文化',
    kind: 'mvp',
    description: '「顧客や安全に不可逆なダメージを与えない」のみを制約として明文化し、範囲内の失敗には介入しない。',
    realizes: ['L3', 'L4'],
    controlEffects: {},
    design: [
      { param: 'guardrailClarity', op: 'max', value: 0.9 },
      { param: 'micromanagement', op: 'min', value: 0.15 },
    ],
  },
  {
    id: 'P14',
    name: '業務ツール統合ダッシュボード',
    kind: 'mvp',
    description: '日常使う業務ツール内に顧客の反応・関連指標・現場のムダがリアルタイムで流れるように統合する。',
    realizes: ['L1', 'L2'],
    controlEffects: { u1: 0.7 },
    design: [{ param: 'infoIntegration', op: 'max', value: 0.9 }],
  },
  {
    id: 'P15',
    name: '週次定例冒頭5分の実験レビュー',
    kind: 'mvp',
    description: '実験の結果（工数削減・エラー減少・顧客反応）を週次定例の冒頭5分で共有チャネルに即時反映する。',
    realizes: ['L1', 'L2', 'L4'],
    controlEffects: { u4: 0.6 },
    design: [{ param: 'feedbackLatencyWeeks', op: 'min', value: 1 }],
  },
  {
    id: 'P16',
    name: 'ピア称賛・ピアボーナス',
    kind: 'mvp',
    description: '失敗した実験でも再現性のある知見を残せば、同僚から即時に称賛・少額ボーナスが返る。',
    realizes: ['L4'],
    controlEffects: { u4: 0.3, u5: 0.4 },
    design: [{ param: 'feedbackLatencyWeeks', op: 'min', value: 2 }],
  },
  {
    id: 'P17',
    name: '学習ベース評価',
    kind: 'mvp',
    description: '「成功の回数」ではなく「検証した仮説の質と学習の共有」を人事評価の入力信号にする。学習ログはアーカイブ化。',
    realizes: ['L4'],
    controlEffects: {},
    design: [{ param: 'learningEval', op: 'max', value: 0.9 }],
  },
  {
    id: 'P18',
    name: '問いかけ型1on1プロトコル',
    kind: 'mvp',
    description: '上長は正解を出さず「何に違和感があった？次に何を試す？」と問いで返す対話の型を運用する。',
    realizes: ['L4', 'L2'],
    controlEffects: { u5: 0.6 },
    design: [{ param: 'managerAnswers', op: 'min', value: 0.2 }],
  },
  {
    id: 'P19',
    name: '形骸化モニタ',
    kind: 'mvp',
    description: '実験数と学習ログの質の乖離を監視し、閾値超過時に評価入力・テンプレートを見直す（自己修復）。',
    realizes: ['L4', 'L1'],
    controlEffects: {},
    design: [{ param: 'selfRepair', op: 'set', value: true }],
  },

  // ---- 従来型施策 ----
  {
    id: 'P01',
    name: '経営層の講話・キックオフ',
    kind: 'conventional',
    description: '四半期ごとに経営層が理念・危機感・期待を語る。情報は業務ツールとは別系統で届く。',
    realizes: ['L1'],
    controlEffects: {},
    design: [],
    pulses: [{ control: 'u1', amount: 0.85, interval: 13 }],
  },
  {
    id: 'P02',
    name: '社内報・理念浸透施策',
    kind: 'conventional',
    description: '月次の社内報や理念カードで価値観・成功事例を発信する。',
    realizes: ['L1'],
    controlEffects: {},
    design: [],
    pulses: [{ control: 'u1', amount: 0.5, interval: 4 }],
  },
  {
    id: 'P03',
    name: '年次表彰制度',
    kind: 'conventional',
    description: '年に1回、成果を上げた個人・チームを表彰する。',
    realizes: ['L4'],
    controlEffects: { u4: 0.25 },
    design: [],
  },
  {
    id: 'P04',
    name: 'マインドセット研修',
    kind: 'conventional',
    description: '半期ごとに主体性・挑戦をテーマとした集合研修を実施する。',
    realizes: ['L1'],
    controlEffects: { u5: 0.1 },
    design: [],
    pulses: [{ control: 'u1', amount: 0.6, interval: 26 }],
  },

  // ---- アンチパターン ----
  {
    id: 'P21',
    name: '実験回数KPI・ランキング',
    kind: 'antipattern',
    description: '実験・提案の件数を KPI 化し、部署別ランキングを掲示する。',
    realizes: ['L4'],
    controlEffects: { u4: 0.3 },
    design: [{ param: 'kpiCountMode', op: 'set', value: true }],
  },
  {
    id: 'P22',
    name: '実験提出の義務化（ノルマ）',
    kind: 'antipattern',
    description: '月◯件の改善提案・実験宣言を全員に義務付ける。',
    realizes: ['L2'],
    controlEffects: { u2: 0.3 },
    design: [{ param: 'coercion', op: 'max', value: 0.8 }],
  },
  {
    id: 'P23',
    name: '失敗時の報告義務・上長介入',
    kind: 'antipattern',
    description: '実験が失敗した時点で上長への報告と是正計画の提出を求める。',
    realizes: ['L3', 'L4'],
    controlEffects: {},
    design: [{ param: 'micromanagement', op: 'set', value: 0.9 }],
  },
];

const KIND_ORDER: Record<PhysicalKind, number> = { mvp: 0, conventional: 1, antipattern: 2 };

/** 選択された施策から操作量と設計パラメータを合成する。アンチパターンは最後に適用され、良い設計を上書きする。 */
export function composeFromMeasures(measureIds: string[]): { controls: ControlVector; design: DesignParams } {
  const selected = physicalElements
    .filter((p) => measureIds.includes(p.id))
    .sort((a, b) => KIND_ORDER[a.kind] - KIND_ORDER[b.kind]);

  const controls: ControlVector = { ...baselineControls };
  const design: DesignParams = { ...baselineDesign, pulses: [] };

  for (const p of selected) {
    for (const [k, v] of Object.entries(p.controlEffects) as [keyof ControlVector, number][]) {
      controls[k] = 1 - (1 - controls[k]) * (1 - v);
    }
    for (const e of p.design) {
      const cur = design[e.param];
      let next: number | boolean;
      if (e.op === 'set') next = e.value;
      else if (e.op === 'min') next = Math.min(cur as number, e.value as number);
      else next = Math.max(cur as number, e.value as number);
      (design as unknown as Record<string, number | boolean>)[e.param] = next;
    }
    for (const pulse of p.pulses ?? []) design.pulses.push({ ...pulse, source: p.name });
  }
  return { controls, design };
}
