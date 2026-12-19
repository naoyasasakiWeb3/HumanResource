import { STATE_THRESHOLD, targetStates } from './scope';
import type { LogicalInterface, LogicalSubsystem, Requirement, SystemFunction } from './types';

/** 最上位目的 R0 ／ システム要求 T1〜T8（R0 から導出）／ 制約 C1〜C3 */
export const requirements: Requirement[] = [
  {
    id: 'R0',
    kind: 'objective',
    name: '自律的な課題発見・仮説検証の維持',
    text: '構成員が外部からの指示を待たず、自律的に課題を発見し、仮説検証（行動）を繰り返す状態を維持すること。',
    status: 'on-hold',
    statusNote:
      '検証・評価手法（指標と測定手段）の設計は保留。数値ややり方だけが一人歩きして正しく測れなくなるリスクが高く、設計が難しいため、システム設計を先に進める。',
    verification:
      '（保留）検証・評価手法は未設計。現在の判定値（直近12週の能動行動率の平均 0.30 以上、ピーク比 0.70 以上）はシミュレーション用の暫定値で、現実の指標ではない。なお現行のシミュレーション指標は、自発起点と強制起点の行動を区別していない。',
  },
  ...targetStates.map<Requirement>((t) => ({
    id: t.id,
    kind: 'requirement',
    parent: 'R0',
    name: t.name,
    text: t.statement,
    verification: `検証指標（直近12週平均）が ${STATE_THRESHOLD} 以上。指標：${t.indicator}。現場では「${t.observables.join('」「')}」、知覚では ${t.perception} で測る。`,
  })),
  {
    id: 'C1',
    kind: 'constraint',
    status: 'provisional',
    statusNote: '制約 C1〜C3 は暫定。R0 の検証・評価手法の設計とともに、位置づけ（R0 の評価条件か、設計上の制約か）を再検討する。',
    name: '非強制性',
    text: '入力信号は「命令・ノルマ」ではなく「選択肢・余白・情報」に限定する。',
    verification: '強制度（ノルマ化）が 0.20 以下。',
  },
  {
    id: 'C2',
    kind: 'constraint',
    status: 'provisional',
    statusNote: '制約 C1〜C3 は暫定。R0 の検証・評価手法の設計とともに、位置づけ（R0 の評価条件か、設計上の制約か）を再検討する。',
    name: '低遅延',
    text: '行動から結果のフィードバックまでの遅延時間を最小化する。',
    verification: 'フィードバック遅延が 2 週以下。',
  },
  {
    id: 'C3',
    kind: 'constraint',
    status: 'provisional',
    statusNote: '制約 C1〜C3 は暫定。R0 の検証・評価手法の設計とともに、位置づけ（R0 の評価条件か、設計上の制約か）を再検討する。',
    name: '自己修復性',
    text: '数値目標のハック（グッドハートの法則）が起きた際、形骸化を検知・補正できること。',
    verification: '後半26週の形骸化度の最大値が 0.30 以下。',
  },
];

export const functions: SystemFunction[] = [
  {
    id: 'F1',
    name: '意味づけ・解像度向上',
    nameEn: 'Sensemaking',
    description: '自分の行動が顧客や組織のどこに影響するかの因果関係を可視化する。課題の直し方・確かめ方が、自分の仕事の粒度で見えること（T6）も支える。試した結果が何につながったかが見えることで、次の課題を自分で見つけられる状態（T8）も支える。',
    satisfies: ['T1', 'T6', 'T8'],
  },
  {
    id: 'F2',
    name: '摩擦低減・トリガー',
    nameEn: 'Friction Reduction',
    description: '最初の一歩（マイクロアクション）の実行コストを極限まで下げ、日常業務の中で自然に発火させる。余白を超えて求めず、断れる状態（T7）も、この機能が支える。',
    satisfies: ['T2', 'T3', 'T7', 'C1'],
  },
  {
    id: 'F3',
    name: '高速フィードバック',
    nameEn: 'Fast Feedback',
    description: '行動によって生じた変化（成果・反応・データ）を即座に本人へ返す。結果が返ることで、習熟と次の難易度が見えること（T6）も支える。返った結果・反応を振り返り、次の課題の手がかりにできること（T8）も支える。',
    satisfies: ['T4', 'T6', 'T8', 'C2', 'C3'],
  },
  {
    id: 'F4',
    name: '心理的ダンパー',
    nameEn: 'Safety & Learning',
    description: '行動に伴う失敗のコストを吸収し、ペナルティではなく「システムの学習データ」へ変換する。',
    satisfies: ['T3', 'T5', 'C1', 'C3'],
  },
];

export const logicalSubsystems: LogicalSubsystem[] = [
  { id: 'L1', name: '情報・目的系', scope: '戦略、顧客データ、現場KPIの可視化', performs: ['F1', 'F3'] },
  { id: 'L2', name: '業務プロセス系', scope: '日々のワークフロー、ツール、会議体', performs: ['F2', 'F3'] },
  { id: 'L3', name: '権限・リソース系', scope: '裁量範囲、予算、時間の余白', performs: ['F2', 'F4'] },
  { id: 'L4', name: '評価・承認系', scope: '人事評価、ピア承認、キャリア接続', performs: ['F3', 'F4'] },
];

/** N²図の上三角（6ペア）。given は元設計、derived は網羅性確保のための補完。 */
export const logicalInterfaces: LogicalInterface[] = [
  {
    id: 'IF-13',
    pair: ['L1', 'L3'],
    failureMode: '現場の課題は見えているが、改善するための時間・予算の裁量がなく無力感（学習性無力感）を生む。',
    design: '課題の可視化と同時に、一定枠内（例：週2時間・数万円）で上長承認なしに試せる「自律実行枠」を直結させる。',
    source: 'given',
    simParams: ['u1', 'u3'],
  },
  {
    id: 'IF-24',
    pair: ['L2', 'L4'],
    failureMode: '業務フロー上で挑戦を促しても、評価系が減点方式（失敗＝マイナス）のため、誰もトリガーを引かない。',
    design: '「成功の回数」ではなく「検証した仮説の質と学習の共有」を評価系への入力信号に切り替える。',
    source: 'given',
    simParams: ['learningEval', 'kpiCountMode'],
  },
  {
    id: 'IF-12',
    pair: ['L1', 'L2'],
    failureMode: '経営の理念や顧客の声が「社内報」という別系統にあり、日々の業務ツールと断絶している。',
    design: '日常使う業務ツールや定例レビューの画面内に、顧客の反応や関連指標がリアルタイムで流れるように統合する。',
    source: 'given',
    simParams: ['infoIntegration'],
  },
  {
    id: 'IF-34',
    pair: ['L3', 'L4'],
    failureMode: '権限委譲したのに、失敗した瞬間にマイクロマネジメント（強制介入）が発生し、信頼系が破綻する。',
    design: '失敗の許容範囲（ガードレール）を事前に明文化し、範囲内の失敗には介入せず「振り返りデータ」としてのみ扱う。',
    source: 'given',
    simParams: ['guardrailClarity', 'micromanagement'],
  },
  {
    id: 'IF-23',
    pair: ['L2', 'L3'],
    failureMode: '実験枠（余白）を制度上は与えても、業務フローが既存タスクで埋まっており実際には使えない（余白の侵食）。',
    design: '実験枠をカレンダー・タスク管理上の保護ブロックとして業務フローに組み込み、宣言テンプレートから直接予約できるようにする。',
    source: 'derived',
    simParams: ['u2', 'u3'],
  },
  {
    id: 'IF-14',
    pair: ['L1', 'L4'],
    failureMode: '可視化される指標と評価される指標が食い違い、「見えている課題」より「評価される数字」を追う行動に分裂する。',
    design: '評価系の入力を、可視化された学習ログ・顧客反応から直接取得し、回数ではなく学習の質との乖離を監視する。',
    source: 'derived',
    simParams: ['kpiCountMode', 'selfRepair'],
  },
];
