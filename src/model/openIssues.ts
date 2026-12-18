import type { RequirementId } from './types';

/**
 * 保留中・暫定の論点。解決したら、ここから外して該当モデルに反映する。
 * 画面（目的とスコープ）の冒頭と、SysML 出力に残す。
 */
export interface OpenIssue {
  id: string;
  title: string;
  detail: string;
  status: 'on-hold' | 'provisional';
  relates: RequirementId[];
}

export const openIssues: OpenIssue[] = [
  {
    id: 'OI-1',
    title: 'R0 の検証・評価手法（指標と測定手段）',
    detail:
      '数値ややり方だけが一人歩きして、結局は正しく測れなくなることが多いため、設計が難しい。システム設計を先に進め、検証・評価手法は別途設計する。現在の R0 判定値（行動率 0.30／ピーク比 0.70）はシミュレーション用の暫定値で、現実の指標ではない。',
    status: 'on-hold',
    relates: ['R0'],
  },
  {
    id: 'OI-2',
    title: '制約 C1〜C3 の位置づけ',
    detail:
      '暫定。R0 の検証・評価手法の設計とともに、R0 の評価条件として扱うか、設計上の制約として扱うかを再検討する。C1（非強制性）は T3 と内容が重なっている点も、あわせて整理する。',
    status: 'provisional',
    relates: ['C1', 'C2', 'C3'],
  },
  {
    id: 'OI-3',
    title: 'システム要求 T の検証基準と測定手段',
    detail:
      '検証基準 0.5 は仮置き。測定手段（知覚ベース／業務ログ）も未決定。OI-1 の検証・評価手法の設計とあわせて決める。T6・T7 の検証指標は、既存の環境側の量から仮に組んだ設計判断である。危機の訴求が常態化している度合いは、環境側の変数がまだないため T7 の指標に入っていない。',
    status: 'provisional',
    relates: ['T1', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'],
  },
  {
    id: 'OI-4',
    title: 'コンテキスト（オブジェクト・業務場面・6側面）の位置づけ',
    detail:
      '暫定。先に周囲から洗い出した版。システム要求の分解（第3階層の各葉）から、アプローチ・達成手段を経て、必要なコンテキストを導き直す。導き直したあと、どの葉からも要求されないオブジェクトは削除候補、必要なのに載っていないものは追加候補にする。',
    status: 'provisional',
    relates: ['T1', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'],
  },
];
