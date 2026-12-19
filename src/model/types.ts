export type StateId = 'T1' | 'T2' | 'T3' | 'T4' | 'T5' | 'T6' | 'T7' | 'T8';
export type RequirementId = 'R0' | StateId | 'C1' | 'C2' | 'C3';
export type FunctionId = 'F1' | 'F2' | 'F3' | 'F4';
export type LogicalId = 'L1' | 'L2' | 'L3' | 'L4';
export type ControlId = 'u1' | 'u2' | 'u3' | 'u4' | 'u5';
export type SceneId = 'S1' | 'S2' | 'S3' | 'S4' | 'S5' | 'S6' | 'S7' | 'S8' | 'S9' | 'S10';

/**
 * objective  : 最上位目的（アウトカム）。妥当性確認（right system）の対象
 * requirement: システム要求。検証（built right）の対象
 * constraint : 制約
 */
export type RequirementKind = 'objective' | 'requirement' | 'constraint';

export interface Requirement {
  id: RequirementId;
  kind: RequirementKind;
  name: string;
  text: string;
  /** 導出元の要求（システム要求 T は R0 から導出される） */
  parent?: RequirementId;
  /** on-hold: 検証・評価手法の設計を保留している／provisional: 暫定（今後の検証手法の設計とともに再検討する） */
  status?: 'on-hold' | 'provisional';
  statusNote?: string;
  /** シミュレーション上での検証方法 */
  verification: string;
}

export interface SystemFunction {
  id: FunctionId;
  name: string;
  nameEn: string;
  description: string;
  satisfies: RequirementId[];
}

export interface LogicalSubsystem {
  id: LogicalId;
  name: string;
  scope: string;
  performs: FunctionId[];
}

/** 動機ベクトルの2軸：対象（自己/他者・世界）× 極性（獲得・接近/回避・解消） */
export type Target = 'self' | 'other';
export type Polarity = 'approach' | 'avoid';
export type SceneRole = 'ignition' | 'dual' | 'cruise';

export interface Scene {
  id: SceneId;
  name: string;
  target: Target;
  polarity: Polarity;
  role: SceneRole;
  /** 点火（行動の初速）への寄与 0..1 */
  ignition: number;
  /** 持続（自律循環）への寄与 0..1 */
  cruise: number;
  energy: string;
  example: string;
}

export interface Control {
  id: ControlId;
  name: string;
  nameEn: string;
  description: string;
  /** この操作量を主に保持する論理サブシステム */
  logical: LogicalId[];
  /** この操作量が実現する機能 */
  functions: FunctionId[];
  failureMode: string;
  /** 失敗モードで負の干渉を受ける要素 */
  failureAffects: (ControlId | SceneId)[];
}

/** ◎=主駆動(2) / ○=補助(1) */
export type LinkStrength = 1 | 2;

export interface ControlSceneLink {
  control: ControlId;
  scene: SceneId;
  strength: LinkStrength;
}

export interface LogicalInterface {
  id: string;
  pair: [LogicalId, LogicalId];
  failureMode: string;
  design: string;
  /** given: 元の設計書に記載 / derived: N²分析で補完した組み合わせ */
  source: 'given' | 'derived';
  /** シミュレーション上でこのインターフェース品質を表すパラメータ */
  simParams: (keyof import('../sim/types').DesignParams | ControlId)[];
}

export type Polarity2 = '+' | '-';

export interface LoopNode {
  id: string;
  label: string;
  x: number;
  y: number;
  kind: 'control' | 'scene' | 'state' | 'output';
}

export interface LoopEdge {
  from: string;
  to: string;
  polarity: Polarity2;
  /** 遅延を伴う因果か */
  delayed?: boolean;
}

export interface CausalLoop {
  id: string;
  type: 'R' | 'B';
  name: string;
  description: string;
  path: string[];
}
