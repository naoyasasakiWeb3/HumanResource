import type { TransitionExternalRef, TransitionId } from './transitions';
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
  /**
   * relates 以外に、論点に関係する要素（感情の遷移 TP・大目的など）。
   * relates は、論点が保留・暫定の状態を扱う要求として読まれる（validateModel・状況と次の論点の規則）。
   * 状態を扱うのではなく、関係するだけの要求はこちらに置く。
   */
  refs?: (RequirementId | TransitionId | TransitionExternalRef)[];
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
      '検証基準 0.5 は仮置き。測定手段（知覚ベース／業務ログ）も未決定。OI-1 の検証・評価手法の設計とあわせて決める。T6・T7・T8 の検証指標は、既存の環境側の量から仮に組んだ設計判断である。危機の訴求が常態化している度合いは、環境側の変数がまだないため T7 の指標に入っていない。T8 の振り返りの余白（実効 u3）は、T2・T7 の葉への依存として扱い、T8 の指標には入れていない。',
    status: 'provisional',
    relates: ['T1', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'T8'],
  },
  {
    id: 'OI-4',
    title: 'コンテキスト（オブジェクト・業務場面・6側面）の位置づけ',
    detail:
      '暫定。先に周囲から洗い出した版。システム要求の分解（第3階層の各葉）から、アプローチ・達成手段を経て、必要なコンテキストを導き直す。導き直したあと、どの葉からも要求されないオブジェクトは削除候補、必要なのに載っていないものは追加候補にする。',
    status: 'provisional',
    relates: ['T1', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'T8'],
  },
  {
    id: 'OI-5',
    title: '人をまたぐ感情の遷移（伝播）を、システムの内に入れるか',
    detail:
      'モデルの感情状態 S は、1人の構成員の内側の状態として書かれている。感情の遷移（仮説）のうち伝播 TP-PR1・TP-PR2 は、ある人の内側の状態が、別の人やチームの内側の状態の起点になる、人をまたぐ遷移である。大目的と R0 の「働く人」を、構成員1人ずつの集まりとして扱うか、人と人の間で起きることまで含めて扱うかを決めるまで、伝播はシステムの内に入れず、仮説として置く。チームの側の葉の候補「個々の試行が、チームの成果としてまとめて意味づけされ、返る」（T4.4 の葉の候補。TP-PR2 を支える状態の遷移で、チームとしての意味づけをする T が無い）も、この論点が決まるまで葉にしない。',
    status: 'on-hold',
    relates: [],
    refs: ['TP-PR1', 'TP-PR2', 'R0', 'grandPurpose'],
  },
];
