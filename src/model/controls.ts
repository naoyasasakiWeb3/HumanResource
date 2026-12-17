import type { Control, ControlSceneLink } from './types';

/** システム側で操作可能な5つの制御対象（操作量 u） */
export const controls: Control[] = [
  {
    id: 'u1',
    name: '情報の解像度と接続',
    nameEn: 'Information',
    description: '顧客の生の声、現場のムダ、自分の仕事が最終成果にどう繋がっているかの可視化度合い。',
    logical: ['L1'],
    functions: ['F1'],
    failureMode: '課題だけ見せて u3（裁量）がないと、無力感に陥り系が停止する。',
    failureAffects: ['u3'],
  },
  {
    id: 'u2',
    name: '業務フローの摩擦とトリガー',
    nameEn: 'Friction & Trigger',
    description: '最初の一歩（提案・実験・共有）にかかる手間・承認工数の低さと、日常業務内への埋め込み。',
    logical: ['L2'],
    functions: ['F2'],
    failureMode: 'トリガーを「ノルマ・義務」に変えると、S8（自律）が即死する。',
    failureAffects: ['S8'],
  },
  {
    id: 'u3',
    name: '裁量・余白とガードレール',
    nameEn: 'Autonomy & Guardrail',
    description: '上長承認なしで試せる時間・予算の自律枠と、「ここまでは失敗してよい」という安全境界の明文化。',
    logical: ['L3'],
    functions: ['F2', 'F4'],
    failureMode: 'ガードレールが曖昧だと、心理的コストが増大し誰も動かない。',
    failureAffects: ['S8', 'S5'],
  },
  {
    id: 'u4',
    name: 'フィードバックの速度と質',
    nameEn: 'Feedback Loop',
    description: '行動から結果・反応が返ってくるまでの遅延時間と、失敗を学習データとして扱う度合い。',
    logical: ['L1', 'L4'],
    functions: ['F3', 'F4'],
    failureMode: '遅延が大きい（半期評価）と学習ループが切れる。回数KPI化で形骸化する。',
    failureAffects: ['S7', 'S9'],
  },
  {
    id: 'u5',
    name: '関係性と対話プロトコル',
    nameEn: 'Social & Dialogue',
    description: '指示命令ではなく「問い」で返すマネジメントの型や、同僚間で称賛・相談が循環する構造。',
    logical: ['L2', 'L4'],
    functions: ['F3', 'F4'],
    failureMode: '上長が「正解」を出し続けると、S8（自律）が育たず指示待ちに収束する。',
    failureAffects: ['S8'],
  },
];

/** 制御対象 × 心理的シーンの相互作用マトリクス（◎=2 主駆動 / ○=1 補助） */
export const controlSceneLinks: ControlSceneLink[] = [
  { control: 'u1', scene: 'S1', strength: 2 },
  { control: 'u1', scene: 'S2', strength: 2 },
  { control: 'u1', scene: 'S6', strength: 1 },
  { control: 'u1', scene: 'S9', strength: 2 },
  { control: 'u1', scene: 'S5', strength: 1 },

  { control: 'u2', scene: 'S1', strength: 2 },
  { control: 'u2', scene: 'S5', strength: 1 },
  { control: 'u2', scene: 'S7', strength: 1 },

  { control: 'u3', scene: 'S5', strength: 1 },
  { control: 'u3', scene: 'S4', strength: 1 },
  { control: 'u3', scene: 'S8', strength: 2 },
  { control: 'u3', scene: 'S7', strength: 1 },

  { control: 'u4', scene: 'S3', strength: 2 },
  { control: 'u4', scene: 'S7', strength: 2 },
  { control: 'u4', scene: 'S9', strength: 2 },

  { control: 'u5', scene: 'S4', strength: 2 },
  { control: 'u5', scene: 'S3', strength: 1 },
  { control: 'u5', scene: 'S10', strength: 2 },
  { control: 'u5', scene: 'S8', strength: 1 },
];
