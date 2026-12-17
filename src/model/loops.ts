import type { CausalLoop, LoopEdge, LoopNode } from './types';

/** 因果ループ図のノード（座標は 1100×640 のキャンバス上） */
export const loopNodes: LoopNode[] = [
  { id: 'u1', label: 'u1 情報の解像度', x: 105, y: 70, kind: 'control' },
  { id: 'u2', label: 'u2 摩擦低減', x: 105, y: 190, kind: 'control' },
  { id: 'u3', label: 'u3 裁量・ガードレール', x: 105, y: 330, kind: 'control' },
  { id: 'u4', label: 'u4 FB速度・質', x: 105, y: 470, kind: 'control' },
  { id: 'u5', label: 'u5 関係性・対話', x: 105, y: 590, kind: 'control' },

  { id: 'pain', label: '違和感ストック', x: 330, y: 50, kind: 'state' },
  { id: 'S1', label: 'S1 違和感', x: 330, y: 150, kind: 'scene' },
  { id: 'S2', label: 'S2 危機感', x: 330, y: 250, kind: 'scene' },
  { id: 'fatigue', label: '疲弊', x: 330, y: 350, kind: 'state' },
  { id: 'trust', label: '心理的安全性', x: 330, y: 480, kind: 'state' },

  { id: 'H', label: '学習性無力感', x: 560, y: 190, kind: 'state' },
  { id: 'A', label: '能動行動', x: 580, y: 330, kind: 'output' },
  { id: 'fail', label: '失敗', x: 560, y: 480, kind: 'state' },

  { id: 'FB', label: 'フィードバック', x: 780, y: 110, kind: 'state' },
  { id: 'G', label: '形骸化', x: 780, y: 30, kind: 'state' },
  { id: 'repair', label: '形骸化モニタ', x: 1000, y: 30, kind: 'state' },
  { id: 'S7', label: 'S7 有能感', x: 990, y: 190, kind: 'scene' },
  { id: 'S8', label: 'S8 自律・創造', x: 990, y: 330, kind: 'scene' },
  { id: 'S9', label: 'S9 貢献・大義', x: 990, y: 460, kind: 'scene' },
  { id: 'S10', label: 'S10 帰属・共創', x: 780, y: 580, kind: 'scene' },
];

export const loopEdges: LoopEdge[] = [
  { from: 'u1', to: 'S1', polarity: '+' },
  { from: 'u1', to: 'S2', polarity: '+' },
  { from: 'u2', to: 'A', polarity: '+' },
  { from: 'u3', to: 'A', polarity: '+' },
  { from: 'u3', to: 'H', polarity: '-' },
  { from: 'u4', to: 'FB', polarity: '+' },
  { from: 'u4', to: 'G', polarity: '+' },
  { from: 'u5', to: 'trust', polarity: '+' },
  { from: 'u5', to: 'S10', polarity: '+' },

  { from: 'pain', to: 'S1', polarity: '+' },
  { from: 'S1', to: 'A', polarity: '+' },
  { from: 'S1', to: 'H', polarity: '+' },
  { from: 'S2', to: 'A', polarity: '+' },
  { from: 'S2', to: 'H', polarity: '+' },
  { from: 'S2', to: 'fatigue', polarity: '+' },
  { from: 'fatigue', to: 'A', polarity: '-' },
  { from: 'trust', to: 'A', polarity: '+' },
  { from: 'H', to: 'A', polarity: '-' },

  { from: 'A', to: 'pain', polarity: '-' },
  { from: 'A', to: 'FB', polarity: '+', delayed: true },
  { from: 'A', to: 'S8', polarity: '+' },
  { from: 'A', to: 'S10', polarity: '+' },
  { from: 'A', to: 'fail', polarity: '+' },
  { from: 'fail', to: 'trust', polarity: '-' },
  { from: 'fail', to: 'S8', polarity: '-' },

  { from: 'FB', to: 'S7', polarity: '+' },
  { from: 'FB', to: 'S9', polarity: '+' },
  { from: 'FB', to: 'H', polarity: '-' },
  { from: 'G', to: 'FB', polarity: '-' },
  { from: 'G', to: 'repair', polarity: '+' },
  { from: 'repair', to: 'G', polarity: '-' },

  { from: 'S7', to: 'A', polarity: '+' },
  { from: 'S8', to: 'A', polarity: '+' },
  { from: 'S9', to: 'A', polarity: '+' },
  { from: 'S10', to: 'A', polarity: '+' },
];

export const causalLoops: CausalLoop[] = [
  {
    id: 'R1',
    type: 'R',
    name: '有能感ループ',
    description: '行動 → 結果が即座に返る → 「できた」実感 → 次の挑戦。遅延が大きいと切れる。',
    path: ['A', 'FB', 'S7', 'A'],
  },
  {
    id: 'R2',
    type: 'R',
    name: '自律ループ',
    description: '自分の裁量で試す → 自己決定感 → さらに自分で試す。ノルマ化・介入で即死する。',
    path: ['A', 'S8', 'A'],
  },
  {
    id: 'R3',
    type: 'R',
    name: '貢献ループ',
    description: '行動 → 顧客・同僚の反応 → 意味の実感 → 困難でも踏ん張る。',
    path: ['A', 'FB', 'S9', 'A'],
  },
  {
    id: 'R4',
    type: 'R',
    name: '共創ループ',
    description: '実験の共有 → 仲間との連帯 → 個人のエネルギー低下を相互補完。',
    path: ['A', 'S10', 'A'],
  },
  {
    id: 'R5',
    type: 'R',
    name: '自己効力回復ループ（逆回転で無力感の悪循環）',
    description: '行動 → 手応え → 無力感の解消 → 行動。逆回転すると「動かない → 手応えなし → 無力感 → 動かない」。',
    path: ['A', 'FB', 'H', 'A'],
  },
  {
    id: 'B1',
    type: 'B',
    name: '違和感消費ループ',
    description: '行動で違和感が解消されると点火源が減る。点火系だけでは必ず減衰する理由。',
    path: ['A', 'pain', 'S1', 'A'],
  },
  {
    id: 'B2',
    type: 'B',
    name: '減点萎縮ループ',
    description: '行動 → 失敗 → 減点・叱責 → 心理的安全性低下 → 行動抑制。',
    path: ['A', 'fail', 'trust', 'A'],
  },
  {
    id: 'B3',
    type: 'B',
    name: '介入ループ',
    description: '行動 → 失敗 → マイクロマネジメント → 自律感の喪失 → 行動抑制。',
    path: ['A', 'fail', 'S8', 'A'],
  },
  {
    id: 'B4',
    type: 'B',
    name: '自己修復ループ',
    description: '形骸化を検知 → 評価入力・テンプレートを補正 → 形骸化を抑制（C3）。',
    path: ['G', 'repair', 'G'],
  },
];
