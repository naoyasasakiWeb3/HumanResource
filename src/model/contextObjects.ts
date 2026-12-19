import type { LogicalId, StateId } from './types';

/**
 * システムコンテキスト：設計対象の周囲にいる「考慮すべきオブジェクト」と、それが現れる業務場面。
 *
 * - オブジェクトは、人・役割だけでなく、場・道具・情報・制度・場所も含む（T の失敗モードの多くは制度や情報の側に出るため）。
 * - 人は人物ではなく役割で扱う（同じ人が、場面により上長にも部下にもなる）。
 * - 設計との距離を3区分する：設計対象／調整可能な隣接／所与。
 * - 各オブジェクトは、モデルのどの変数（u・IF・S など）を運ぶ担い手かを紐づける。
 */

export type ObjectKind = 'actor' | 'venue' | 'tool' | 'info' | 'institution' | 'place';
export type Zone = 'design' | 'adjacent' | 'given';

export const kindLabel: Record<ObjectKind, string> = {
  actor: '人・役割',
  venue: '場・会議体',
  tool: '道具・システム',
  info: '情報・成果物',
  institution: '制度・規則',
  place: '場所',
};

export const kindOrder: ObjectKind[] = ['actor', 'venue', 'tool', 'info', 'institution', 'place'];

export const zoneLabel: Record<Zone, { name: string; desc: string }> = {
  design: { name: '設計対象', desc: '本システムで設計・導入するもの（P 層の施策）' },
  adjacent: { name: '調整可能な隣接', desc: '既存のもの。連携や運用の変更はできるが、置き換えは限定的' },
  given: { name: '所与', desc: '変えられない前提。設計は、これに合わせる' },
};

export const zoneOrder: Zone[] = ['design', 'adjacent', 'given'];

export interface ContextObject {
  id: string;
  name: string;
  /** 図に出す短い名前 */
  short: string;
  kind: ObjectKind;
  zone: Zone;
  desc: string;
  /** 考慮すべきこと */
  watch: string;
  /** このオブジェクトが運ぶ（担う）モデルの変数・要素 */
  carries: string[];
  /** 関連する論理サブシステム */
  logical: LogicalId[];
}

export const ctxObjects: ContextObject[] = [
  // ---- 人・役割 ----
  {
    id: 'member',
    name: '構成員（当事者）',
    short: '構成員',
    kind: 'actor',
    zone: 'given',
    desc: '能動的に動く当事者。上長から見れば部下。役割は相対で、同じ人が場面により上長にも部下にもなる。',
    watch: '責任範囲・知識・注意資源・心理状態が人ごとに違う。内部状態（感情状態 S）は、直接は操作できない。',
    carries: ['S1', 'S2', 'S6', 'S8'],
    logical: [],
  },
  {
    id: 'boss',
    name: '上長',
    short: '上長',
    kind: 'actor',
    zone: 'adjacent',
    desc: '構成員の業務を管理・承認・評価する役割。情報の媒介者でもあり、介入や対話の仕方で環境を左右する。',
    watch: '正解を出し続ける、失敗時に介入する、情報を取捨選択して上げる、といった振る舞いが u3・u5 を変える。人は所与だが、対話の型や介入の範囲は設計できる。',
    carries: ['u3', 'u5', 'IF-34'],
    logical: ['L3', 'L4'],
  },
  {
    id: 'colleague',
    name: '同僚・チームメンバー',
    short: '同僚',
    kind: 'actor',
    zone: 'adjacent',
    desc: 'ともに働く仲間。称賛・相談の相手であり、暗黙知の保有者でもある。',
    watch: '称賛や相談が循環するか。ベテランの暗黙知が共有されるか。人の入れ替わりで失われないか。',
    carries: ['u5', 'S10', 'S3'],
    logical: ['L4'],
  },
  {
    id: 'customer',
    name: '顧客',
    short: '顧客',
    kind: 'actor',
    zone: 'given',
    desc: '課題と手応えの源泉。不満・要望・反応を出す。',
    watch: '声の偏り（声の大きい顧客）。個人情報の扱い。直接接するのは一部の職種だけ。',
    carries: ['u1', 'S6', 'S9'],
    logical: ['L1'],
  },
  {
    id: 'other_dept',
    name: '他部門の担当者',
    short: '他部門',
    kind: 'actor',
    zone: 'adjacent',
    desc: '課題の解決や情報の保有で関わる、別部門の人。',
    watch: '縦割りや KPI の責任範囲により、部門をまたぐ課題が誰のものでもなくなる。',
    carries: ['IF-14'],
    logical: ['L1', 'L4'],
  },
  {
    id: 'exec',
    name: '経営層',
    short: '経営層',
    kind: 'actor',
    zone: 'adjacent',
    desc: '理念・戦略・優先度・予算を決める。',
    watch: '本気度と投資の継続が、可視化を形だけの施策にしないかを決める。要約された情報しか届かない。',
    carries: ['u1'],
    logical: ['L1'],
  },
  {
    id: 'hr',
    name: '人事',
    short: '人事',
    kind: 'actor',
    zone: 'adjacent',
    desc: '評価制度と人事運用の担い手。',
    watch: '評価入力を、回数から学習の質へ変えられるか。',
    carries: ['IF-24'],
    logical: ['L4'],
  },
  {
    id: 'it_data',
    name: 'IT・データ管理者',
    short: 'IT・データ',
    kind: 'actor',
    zone: 'adjacent',
    desc: '情報システムとデータの接続・運用を担う。',
    watch: 'サイロ化したデータを統合できるか。運用リソースがあるか。アクセス権を付与できるか。',
    carries: ['IF-12', 'u1'],
    logical: ['L1', 'L2'],
  },
  {
    id: 'issue_owner',
    name: '課題オーナー（役割）',
    short: '課題オーナー',
    kind: 'actor',
    zone: 'design',
    desc: '見えた課題を解決する権限と責任を持つ役割。課題ごとに割り当てる。',
    watch: '所有者が不在・曖昧だと、見えた人は何もできず無力感になる（IF-13）。部門をまたぐと特に曖昧になる。',
    carries: ['u3', 'IF-13'],
    logical: ['L3'],
  },

  // ---- 場・会議体 ----
  {
    id: 'weekly',
    name: '定例会議・振り返り',
    short: '定例会議',
    kind: 'venue',
    zone: 'adjacent',
    desc: 'チームが定期的に集まる場。冒頭5分で実験の結果を共有する設計の置き場所。',
    watch: '既存の定例に載せるか、新設か。時間の枠と、見せる情報の量。',
    carries: ['u4', 'u1'],
    logical: ['L2'],
  },
  {
    id: 'oneonone',
    name: '1on1',
    short: '1on1',
    kind: 'venue',
    zone: 'adjacent',
    desc: '上長と構成員の1対1の対話の場。',
    watch: '正解を出さず、問いで返す型にできるか。頻度と時間。',
    carries: ['u5', 'u4'],
    logical: ['L2', 'L4'],
  },
  {
    id: 'eval_meeting',
    name: '評価面談',
    short: '評価面談',
    kind: 'venue',
    zone: 'adjacent',
    desc: '評価とフィードバックを行う定期の場。',
    watch: '評価が成果の回数でなく、仮説の質と学習の共有を見るか。半期に1度だと遅延が大きい。',
    carries: ['IF-24', 'u4'],
    logical: ['L4'],
  },
  {
    id: 'cross_meeting',
    name: '部門間調整会議',
    short: '部門間会議',
    kind: 'venue',
    zone: 'adjacent',
    desc: '部門をまたぐ課題を扱う場。',
    watch: '誰が所有者かを決める場になっているか。持ち込める人は誰か。',
    carries: ['IF-14'],
    logical: ['L3'],
  },

  // ---- 道具・システム ----
  {
    id: 'chat',
    name: '業務チャット',
    short: '業務チャット',
    kind: 'tool',
    zone: 'adjacent',
    desc: '日常のやりとりの場。3行実験宣言を置く最有力の場所。',
    watch: '通知が注意を奪う。情報を統合すると日常に届く一方、乱立すると別系統になる（IF-12）。',
    carries: ['u2', 'u1', 'IF-12'],
    logical: ['L2'],
  },
  {
    id: 'task_tool',
    name: 'タスク管理・カレンダー',
    short: 'タスク管理',
    kind: 'tool',
    zone: 'adjacent',
    desc: '業務の割り当てと時間管理の道具。実験枠を保護ブロックとして置く先。',
    watch: '実験枠が既存タスクに侵食されない仕組み（IF-23）。',
    carries: ['u2', 'u3', 'IF-23'],
    logical: ['L2'],
  },
  {
    id: 'voc_crm',
    name: 'VOC・CRM・問い合わせ管理',
    short: 'VOC・CRM',
    kind: 'tool',
    zone: 'adjacent',
    desc: '顧客の声と対応履歴の既存の情報源。',
    watch: '記録されない声は消える。記録の粒度・鮮度、見られる範囲。',
    carries: ['u1'],
    logical: ['L1'],
  },
  {
    id: 'biz_systems',
    name: '基幹・品質DB・BI',
    short: '基幹・品質DB',
    kind: 'tool',
    zone: 'adjacent',
    desc: '業務データ・品質データ・指標を持つ既存システム。',
    watch: 'サイロ化、形式の不統一、更新頻度、連携 API の有無。',
    carries: ['u1'],
    logical: ['L1'],
  },
  {
    id: 'dashboard',
    name: '統合ダッシュボード',
    short: '統合ダッシュボード',
    kind: 'tool',
    zone: 'design',
    desc: '日常の業務ツールの中に、顧客反応・指標・現場課題を流す仕組み（P14）。',
    watch: '粒度・鮮度・量を調整できるか。慣れと通知疲れ。運用負荷。',
    carries: ['u1', 'IF-12'],
    logical: ['L1', 'L2'],
  },
  {
    id: 'portal',
    name: '社内報・ポータル',
    short: '社内報',
    kind: 'tool',
    zone: 'adjacent',
    desc: '従来型の発信経路。業務とは別系統で、情報が日常と断絶しやすい。',
    watch: '日常業務と別系統で届くため、u1 の実効値が下がる（IF-12）。',
    carries: ['IF-12'],
    logical: ['L1'],
  },

  // ---- 情報・成果物 ----
  {
    id: 'customer_voice',
    name: '顧客の声・不満',
    short: '顧客の声',
    kind: 'info',
    zone: 'given',
    desc: '顧客が発した不満・要望・反応そのもの。',
    watch: '偏りや誤り。記録されるまでは、構成員の記憶にしかない。',
    carries: ['u1', 'S6'],
    logical: ['L1'],
  },
  {
    id: 'field_waste',
    name: '現場のムダ・違和感',
    short: '現場のムダ',
    kind: 'info',
    zone: 'given',
    desc: '作業の重複・待ち・使いにくさなど。多くはまだデータ化されていない。',
    watch: '観測されていない課題をどう拾うか。解消されれば消える（B1）。',
    carries: ['u1', 'S1', 'B1'],
    logical: ['L1'],
  },
  {
    id: 'strategy',
    name: '理念・戦略・価値基準',
    short: '理念・戦略',
    kind: 'info',
    zone: 'adjacent',
    desc: '何をムダ・不条理とみなすかの基準。',
    watch: '基準が曖昧だと、気づきがばらつく。押し付けは非強制性（C1）に反する。',
    carries: ['u1'],
    logical: ['L1'],
  },
  {
    id: 'kpi',
    name: '現場KPI・指標',
    short: '現場KPI',
    kind: 'info',
    zone: 'adjacent',
    desc: '現場の成果・工数・品質などの数値。',
    watch: '回数 KPI 化で形骸化する（C3）。粒度が粗いと他人ごとになる。',
    carries: ['u1', 'IF-14'],
    logical: ['L1'],
  },
  {
    id: 'declaration',
    name: '3行実験宣言',
    short: '3行実験宣言',
    kind: 'info',
    zone: 'design',
    desc: '「違和感・仮説・次の一手」の3行テンプレート（P11）。気づきを行動に変える最小単位。',
    watch: '書く手間を最小にできるか。重いと、気づきが行動に変わらない（IF-13）。',
    carries: ['u2', 'u4'],
    logical: ['L2'],
  },
  {
    id: 'learning_log',
    name: '学習ログ',
    short: '学習ログ',
    kind: 'info',
    zone: 'design',
    desc: '実験の結果と学びの記録（P17）。共有・アーカイブされ、新しい課題の入口にもなる。',
    watch: '失敗の知見も残るか。件数ではなく質を見られるか。',
    carries: ['u4', 'IF-24'],
    logical: ['L4'],
  },
  {
    id: 'reaction',
    name: '結果・反応',
    short: '結果・反応',
    kind: 'info',
    zone: 'given',
    desc: '行動の結果として生じる変化（工数削減・エラー減少・顧客の反応）と、周囲の反応。',
    watch: '本人に返るまでの遅延。誰の行動の結果かが分かること。',
    carries: ['u4', 'S7', 'S9'],
    logical: ['L1'],
  },

  // ---- 制度・規則 ----
  {
    id: 'experiment_slot',
    name: '実験枠（時間・予算）',
    short: '実験枠',
    kind: 'institution',
    zone: 'design',
    desc: '稼働の一部と少額予算を、事前承認なしで使える枠にした制度（P12）。',
    watch: '制度上あっても、実際に使えるか（業務の侵食）。',
    carries: ['u3', 'IF-23'],
    logical: ['L3'],
  },
  {
    id: 'guardrail',
    name: 'ガードレール規程',
    short: 'ガードレール',
    kind: 'institution',
    zone: 'design',
    desc: '「不可逆な害を与えない」だけを制約とし、範囲内の失敗には介入しないと明文化したもの（P13）。',
    watch: '曖昧だと心理的コストが増える。上長が実際に守るか。',
    carries: ['u3', 'IF-34'],
    logical: ['L3', 'L4'],
  },
  {
    id: 'eval_system',
    name: '人事評価制度',
    short: '人事評価',
    kind: 'institution',
    zone: 'adjacent',
    desc: '評価の基準と運用。',
    watch: '減点方式か、学習ベースか。課題を見せることが評価に使われる恐れ。',
    carries: ['IF-24'],
    logical: ['L4'],
  },
  {
    id: 'authority',
    name: '権限規程・承認フロー',
    short: '権限・承認',
    kind: 'institution',
    zone: 'adjacent',
    desc: '誰が何を承認・決定できるかの定め。',
    watch: '承認が重いほど、最初の一歩が遠くなる。',
    carries: ['u2', 'u3'],
    logical: ['L3'],
  },
  {
    id: 'disclosure',
    name: '情報の公開範囲・アクセス権限',
    short: '公開範囲',
    kind: 'institution',
    zone: 'adjacent',
    desc: '誰が何を見られるかの定め。',
    watch: '権限の壁があると、課題を知る人と、解決できる人に情報が届かない。',
    carries: ['u1'],
    logical: ['L1'],
  },
  {
    id: 'privacy',
    name: '個人情報・守秘のルール',
    short: '個人情報・守秘',
    kind: 'institution',
    zone: 'given',
    desc: '顧客データ等の利用目的、守秘義務、個人の業務ログの扱い。',
    watch: '顧客の声をそのまま出せない場合の匿名化。ログが監視と受け取られる懸念。',
    carries: ['u1'],
    logical: ['L1'],
  },
  {
    id: 'culture',
    name: '組織文化（課題を見せることの意味）',
    short: '組織文化',
    kind: 'institution',
    zone: 'given',
    desc: '課題を見せることが、歓迎されるのか、責任追及と受け取られるのか、という不文律。',
    watch: '見せることが「誰かの失敗の暴露」になると、情報が出ず、見えても無視される。',
    carries: ['u5', 'T5'],
    logical: ['L4'],
  },

  // ---- 場所 ----
  {
    id: 'office',
    name: 'オフィス・リモート',
    short: 'オフィス・リモート',
    kind: 'place',
    zone: 'given',
    desc: 'PC を前提にできる作業環境。',
    watch: '出社とリモートが混在すると、同じ場面を共有しにくい。',
    carries: [],
    logical: [],
  },
  {
    id: 'field',
    name: '現場（工場・店舗など）',
    short: '現場',
    kind: 'place',
    zone: 'given',
    desc: 'PC を使わない作業が中心の環境。',
    watch: 'PC 前提の可視化が届かない。届ける場所と手段が変わる。',
    carries: ['u1'],
    logical: [],
  },
];

export const objectOf = (id: string) => ctxObjects.find((o) => o.id === id)!;

/* ------------------------------------------------------------------ */
/* 業務場面（W）                                                          */
/* ------------------------------------------------------------------ */

export type WorkSceneId = 'W1' | 'W2' | 'W3' | 'W4' | 'W5' | 'W6' | 'W7' | 'W8' | 'W9';

/** info: 情報の流れ／action: 依頼・働きかけ／reaction: 反応・フィードバック／rule: 制約・影響（規範） */
export type FlowKind = 'info' | 'action' | 'reaction' | 'rule';

export const flowKindLabel: Record<FlowKind, string> = {
  info: '情報の流れ',
  action: '依頼・働きかけ',
  reaction: '反応・フィードバック',
  rule: '制約・影響',
};

export interface Flow {
  from: string;
  to: string;
  label: string;
  kind: FlowKind;
  /** この流れが運ぶモデルの変数 */
  carries: string[];
}

export type SceneGroup = 'loop' | 'routine' | 'exception';

export const sceneGroupLabel: Record<SceneGroup, string> = {
  loop: '1周のループ（気づく → 宣言 → 試す → 反応）',
  routine: '定常のイベント',
  exception: '例外的な場面',
};

export interface WorkScene {
  id: WorkSceneId;
  name: string;
  group: SceneGroup;
  /** 何が起きる場面か */
  desc: string;
  /** 関わるシステム要求 T */
  states: StateId[];
  /** T ごとの、この場面との関係（T1 から詳細化している） */
  notes: Partial<Record<StateId, string>>;
  /** 構成員の周囲に並べるオブジェクトの順序（図の円周上の順） */
  ring: string[];
  flows: Flow[];
}

export const workScenes: WorkScene[] = [
  {
    id: 'W1',
    name: '作業中に気づく',
    group: 'loop',
    desc: '日常の作業の中で、ムダや使いにくさに触れて違和感として気づく。または、業務ツールの画面の中で、課題や指標が目に入る。',
    states: ['T1', 'T2'],
    notes: {
      T1: '気づきの入口。体験由来（1）と提示由来（2）の2経路がある。提示の裏側（3〜5）が別系統だと、u1 の実効値が下がる（IF-12）。',
    },
    ring: ['field_waste', 'field', 'it_data', 'biz_systems', 'dashboard', 'voc_crm', 'portal', 'chat', 'culture', 'strategy'],
    flows: [
      { from: 'field_waste', to: 'member', label: '作業中に、手作業・待ち・使いにくさに触れる', kind: 'info', carries: ['u1', 'S1'] },
      { from: 'dashboard', to: 'member', label: '日常の画面の中に、課題・指標・顧客反応が見える', kind: 'info', carries: ['u1', 'IF-12'] },
      { from: 'biz_systems', to: 'dashboard', label: '現場の指標・品質データを集約する', kind: 'info', carries: ['u1'] },
      { from: 'voc_crm', to: 'dashboard', label: '顧客の声・問い合わせを集約する', kind: 'info', carries: ['u1'] },
      { from: 'it_data', to: 'dashboard', label: 'データを接続し、運用する', kind: 'action', carries: ['IF-12'] },
      { from: 'strategy', to: 'member', label: '何をムダ・課題とみなすかの基準になる', kind: 'rule', carries: ['u1'] },
      { from: 'chat', to: 'member', label: '通知が注意を奪う', kind: 'rule', carries: [] },
      { from: 'culture', to: 'member', label: '気づいても、言ってよいかの空気を作る', kind: 'rule', carries: ['u5'] },
      { from: 'field', to: 'member', label: '作業環境が、画面の見られ方（届き方）を決める', kind: 'rule', carries: ['u1'] },
      { from: 'portal', to: 'member', label: '社内報など別系統の情報は、日常の作業と断絶しがち', kind: 'info', carries: ['IF-12'] },
    ],
  },
  {
    id: 'W2',
    name: '顧客対応の直後に気づく',
    group: 'loop',
    desc: '顧客と接した直後に、不満や要望を受け取り、その場で課題として気づく。記録されなければ消える。',
    states: ['T1', 'T2'],
    notes: {
      T1: '顧客に接する職種だけが、体験として受け取る。記録（3）されなければ声は消え、他の人に届かない。',
    },
    ring: ['customer', 'customer_voice', 'privacy', 'voc_crm', 'dashboard', 'disclosure', 'colleague', 'boss'],
    flows: [
      { from: 'customer', to: 'customer_voice', label: '不満・要望・反応を発する', kind: 'info', carries: ['S6'] },
      { from: 'customer_voice', to: 'member', label: '体験として直接受け取る', kind: 'info', carries: ['u1', 'S6'] },
      { from: 'member', to: 'voc_crm', label: '対応内容と顧客の声を記録する', kind: 'action', carries: ['u1'] },
      { from: 'voc_crm', to: 'dashboard', label: '集約し、他の人にも見える形にする', kind: 'info', carries: ['u1'] },
      { from: 'privacy', to: 'voc_crm', label: '利用目的・匿名化の制約をかける', kind: 'rule', carries: ['u1'] },
      { from: 'disclosure', to: 'dashboard', label: '誰に見せてよいかの範囲を決める', kind: 'rule', carries: ['u1'] },
      { from: 'member', to: 'colleague', label: 'その場で共有・相談する', kind: 'action', carries: ['u5'] },
      { from: 'member', to: 'boss', label: '報告する（要約・取捨選択され得る）', kind: 'info', carries: ['u1'] },
    ],
  },
  {
    id: 'W3',
    name: '宣言する（3行で書く）',
    group: 'loop',
    desc: '気づいた違和感を、「違和感・仮説・次の一手」の3行で書き、共有する。',
    states: ['T2', 'T1', 'T3'],
    notes: {
      T1: 'T1 で見えた課題を、行動に変える入口。宣言が重いと、気づきが行動に変わらず、無力感に転じる（IF-13）。',
    },
    ring: ['task_tool', 'declaration', 'chat', 'colleague', 'boss', 'culture', 'authority'],
    flows: [
      { from: 'member', to: 'declaration', label: '違和感・仮説・次の一手を3行で書く', kind: 'action', carries: ['u2'] },
      { from: 'declaration', to: 'chat', label: '業務チャットに投稿する', kind: 'info', carries: ['u2'] },
      { from: 'chat', to: 'colleague', label: '仲間に見え、反応が返りうる', kind: 'info', carries: ['u5'] },
      { from: 'chat', to: 'boss', label: '上長にも見える', kind: 'info', carries: [] },
      { from: 'declaration', to: 'task_tool', label: '実験として登録し、時間枠を予約する', kind: 'action', carries: ['u2', 'IF-23'] },
      { from: 'authority', to: 'member', label: '承認が要るか、不要かを決める', kind: 'rule', carries: ['u2', 'u3'] },
      { from: 'culture', to: 'member', label: '書くことが、批判と受け取られるかを決める', kind: 'rule', carries: ['T5'] },
    ],
  },
  {
    id: 'W4',
    name: '試す（実験枠で実行）',
    group: 'loop',
    desc: '承認なしで使える枠の中で、小さく試す。範囲内の失敗には介入されない。',
    states: ['T2', 'T3', 'T1'],
    notes: {
      T1: '見えた課題が自分の範囲を超えるとき、課題オーナーが不在だと、見えても何もできない（5・6）。',
    },
    ring: ['experiment_slot', 'task_tool', 'guardrail', 'boss', 'colleague', 'issue_owner'],
    flows: [
      { from: 'experiment_slot', to: 'member', label: '承認なしで使える時間・予算を与える', kind: 'rule', carries: ['u3'] },
      { from: 'guardrail', to: 'member', label: '「ここまでは失敗してよい」という範囲を示す', kind: 'rule', carries: ['u3', 'IF-34'] },
      { from: 'task_tool', to: 'member', label: '保護された時間ブロックを確保する', kind: 'rule', carries: ['IF-23'] },
      { from: 'boss', to: 'member', label: '範囲内は介入せず、見守る', kind: 'rule', carries: ['u3', 'IF-34'] },
      { from: 'member', to: 'issue_owner', label: '自分の範囲を超える課題は、所有者に渡し、協力を頼む', kind: 'action', carries: ['IF-13'] },
      { from: 'issue_owner', to: 'member', label: '解決の権限・資源が返る（所有者がいなければ止まる）', kind: 'action', carries: ['u3'] },
      { from: 'guardrail', to: 'boss', label: '介入しない範囲が明文化され、上長も守る', kind: 'rule', carries: ['IF-34'] },
      { from: 'colleague', to: 'member', label: '協力し、相談に乗る', kind: 'action', carries: ['u5'] },
    ],
  },
  {
    id: 'W5',
    name: '結果が返る・共有する',
    group: 'loop',
    desc: '試した結果と周囲の反応が返り、学びを記録して共有する。新しい課題の入口にもなる。',
    states: ['T4', 'T5', 'T1', 'T8'],
    notes: {
      T1: '解消された課題は消える（B1）。学びが新しい課題の可視化（6）に戻ることが、T1 の枯渇を防ぐ入口になる。',
    },
    ring: ['customer', 'reaction', 'colleague', 'learning_log', 'dashboard', 'weekly'],
    flows: [
      { from: 'member', to: 'learning_log', label: '結果と学びを記録する（失敗も）', kind: 'action', carries: ['u4'] },
      { from: 'customer', to: 'reaction', label: '顧客の反応が、結果として現れる', kind: 'info', carries: ['S9'] },
      { from: 'reaction', to: 'member', label: '工数削減・エラー減少・顧客の反応が返る', kind: 'reaction', carries: ['u4', 'S7', 'S9'] },
      { from: 'colleague', to: 'member', label: '称賛・感謝・相談が返る', kind: 'reaction', carries: ['u5', 'S3', 'S10'] },
      { from: 'learning_log', to: 'colleague', label: '共有・アーカイブされ、学びが広がる', kind: 'info', carries: ['u4'] },
      { from: 'learning_log', to: 'dashboard', label: '学びが、課題の可視化にも戻る', kind: 'info', carries: ['u1'] },
      { from: 'dashboard', to: 'weekly', label: '結果を、定例の冒頭5分で共有する', kind: 'info', carries: ['u4'] },
      { from: 'weekly', to: 'member', label: '反応・称賛が返る', kind: 'reaction', carries: ['u4'] },
    ],
  },
  {
    id: 'W6',
    name: '定例・1on1',
    group: 'routine',
    desc: 'チームの定例会議と、上長との1on1。課題が日常の会議の中で見え、問いで返される。',
    states: ['T1', 'T4', 'T5', 'T8'],
    notes: {
      T1: '課題が「日常の会議」の中で全員の目に入る場。経営層・戦略（5〜7）から届く基準が、何を課題とみなすかを決める。',
    },
    ring: ['dashboard', 'weekly', 'office', 'colleague', 'oneonone', 'boss', 'strategy', 'exec'],
    flows: [
      { from: 'dashboard', to: 'weekly', label: '指標と実験の結果を、定例の冒頭で見せる', kind: 'info', carries: ['u1', 'u4'] },
      { from: 'weekly', to: 'member', label: '課題が全員の目に入る', kind: 'info', carries: ['u1'] },
      { from: 'member', to: 'oneonone', label: '違和感・仮説を話す', kind: 'action', carries: ['u5'] },
      { from: 'boss', to: 'oneonone', label: '正解を出さず、問いで返す', kind: 'action', carries: ['u5'] },
      { from: 'boss', to: 'exec', label: '要約して上げる（取捨選択される）', kind: 'info', carries: ['u1'] },
      { from: 'exec', to: 'strategy', label: '優先度・価値基準を示す', kind: 'info', carries: ['u1'] },
      { from: 'strategy', to: 'boss', label: '基準が現場に伝わる', kind: 'rule', carries: ['u1'] },
      { from: 'colleague', to: 'weekly', label: '同僚の課題・実験も共有される', kind: 'info', carries: ['u5'] },
      { from: 'office', to: 'weekly', label: '出社とリモートの混在が、場の共有を難しくする', kind: 'rule', carries: [] },
    ],
  },
  {
    id: 'W7',
    name: '失敗した場面',
    group: 'exception',
    desc: '試したことがうまくいかなかった。失敗が罰になるか、学習として扱われるかが分かれる。',
    states: ['T5', 'T3', 'T1'],
    notes: {
      T1: '失敗や課題を見せることが安全でなければ、人は課題を隠す。見える（T1）には、見せても罰されない（T5）が前提になる。',
    },
    ring: ['learning_log', 'eval_system', 'culture', 'colleague', 'boss', 'guardrail'],
    flows: [
      { from: 'member', to: 'learning_log', label: '失敗した事実と学びを記録する', kind: 'action', carries: ['u4'] },
      { from: 'boss', to: 'member', label: '範囲外なら介入・是正計画。範囲内なら介入しない', kind: 'action', carries: ['IF-34'] },
      { from: 'guardrail', to: 'boss', label: '介入しない範囲を明文化する', kind: 'rule', carries: ['IF-34'] },
      { from: 'eval_system', to: 'member', label: '失敗が評価に響くかを決める', kind: 'rule', carries: ['IF-24'] },
      { from: 'colleague', to: 'member', label: '学びを共有し、称賛する', kind: 'reaction', carries: ['u5', 'S3'] },
      { from: 'culture', to: 'member', label: '責任追及か、学習かを決める', kind: 'rule', carries: ['T5'] },
      { from: 'learning_log', to: 'eval_system', label: '学習の質を、評価の入力にする', kind: 'info', carries: ['IF-24'] },
    ],
  },
  {
    id: 'W8',
    name: '評価・報告',
    group: 'routine',
    desc: '評価面談と、上への報告。成果の数字と学びのどちらが、どう評価に使われるかが決まる。',
    states: ['T4', 'T5', 'T1'],
    notes: {
      T1: '課題を見せることが評価に使われると感じれば、課題は隠される。見えた課題を評価でどう扱うかが T1 を左右する。',
    },
    ring: ['hr', 'eval_system', 'kpi', 'learning_log', 'eval_meeting', 'boss', 'exec'],
    flows: [
      { from: 'member', to: 'eval_meeting', label: '学習ログ・実験の成果を示す', kind: 'info', carries: ['u4'] },
      { from: 'learning_log', to: 'eval_meeting', label: '評価の根拠になる', kind: 'info', carries: ['u4'] },
      { from: 'eval_system', to: 'eval_meeting', label: '評価の基準（回数か、学習の質か）を与える', kind: 'rule', carries: ['IF-24'] },
      { from: 'boss', to: 'eval_meeting', label: '評価者として参加する', kind: 'action', carries: ['IF-24'] },
      { from: 'hr', to: 'eval_system', label: '制度を運用・改定する', kind: 'action', carries: ['IF-24'] },
      { from: 'kpi', to: 'eval_system', label: '数値が評価に使われる（形骸化の恐れ）', kind: 'info', carries: ['IF-14', 'C3'] },
      { from: 'boss', to: 'exec', label: '部門の状況を報告する', kind: 'info', carries: ['u1'] },
      { from: 'exec', to: 'boss', label: '優先度・予算を示す', kind: 'rule', carries: [] },
    ],
  },
  {
    id: 'W9',
    name: '部門をまたぐ課題',
    group: 'exception',
    desc: '課題が自部門の外にあり、他部門の協力や所有者の決定が必要になる。',
    states: ['T1', 'T2'],
    notes: {
      T1: '顧客の不満のように部門をまたぐ課題は、所有者が曖昧になりやすい。見えても誰のものでもない状態が、自分ごと化を妨げる。',
    },
    ring: ['voc_crm', 'disclosure', 'kpi', 'other_dept', 'cross_meeting', 'issue_owner', 'authority'],
    flows: [
      { from: 'voc_crm', to: 'member', label: '顧客の不満が、自部門の外で起きていると分かる', kind: 'info', carries: ['u1'] },
      { from: 'disclosure', to: 'member', label: '他部門の情報を、見られる範囲を決める', kind: 'rule', carries: ['u1'] },
      { from: 'member', to: 'other_dept', label: '課題を伝え、協力を頼む', kind: 'action', carries: ['IF-14'] },
      { from: 'member', to: 'cross_meeting', label: '課題を会議に持ち込む', kind: 'action', carries: ['IF-14'] },
      { from: 'other_dept', to: 'cross_meeting', label: '自部門の事情を持ち込む', kind: 'action', carries: ['IF-14'] },
      { from: 'issue_owner', to: 'cross_meeting', label: '所有者を決める・引き取る', kind: 'action', carries: ['IF-13'] },
      { from: 'kpi', to: 'other_dept', label: '部門KPIの責任範囲が、引き取りを妨げる', kind: 'rule', carries: ['IF-14'] },
      { from: 'authority', to: 'issue_owner', label: '部門を越える権限があるかを決める', kind: 'rule', carries: ['u3'] },
    ],
  },
];

export const sceneOf = (id: WorkSceneId) => workScenes.find((s) => s.id === id)!;

/** あるオブジェクトが登場する場面 */
export const scenesOfObject = (objId: string): WorkSceneId[] =>
  workScenes
    .filter((s) => objId === 'member' || s.flows.some((f) => f.from === objId || f.to === objId))
    .map((s) => s.id);

/* ------------------------------------------------------------------ */
/* 6側面の T1 コンテキスト項目と、オブジェクト／場面との対応                    */
/* ------------------------------------------------------------------ */

/**
 * 項目が、どのオブジェクト（または場面 W）に関わるか。空配列は、オブジェクトではなく
 * 「変化・制約」としての条件（時間的制約、組織の変化、外部の出来事、進行順序）。
 */
export const itemRefs: Record<string, string[]> = {
  'T1-A1-1': ['member'],
  'T1-A1-2': ['member', 'customer', 'field'],
  'T1-A1-3': ['member'],
  'T1-A1-4': ['member', 'chat'],
  'T1-A1-5': ['member', 'culture'],
  'T1-A1-6': ['boss', 'other_dept', 'colleague'],
  'T1-A2-1': ['customer_voice', 'field_waste'],
  'T1-A2-2': ['strategy'],
  'T1-A2-3': ['dashboard', 'kpi'],
  'T1-A2-4': ['voc_crm', 'biz_systems', 'dashboard'],
  'T1-A2-5': ['field_waste', 'member'],
  'T1-A2-6': ['dashboard'],
  'T1-A3-1': ['W1', 'W2', 'W3', 'W4', 'W5', 'W6', 'W7', 'W8', 'W9'],
  'T1-A3-2': ['W1', 'W2', 'W6'],
  'T1-A3-3': ['office', 'field'],
  'T1-A3-4': [],
  'T1-A3-5': ['W3', 'W4', 'task_tool'],
  'T1-A4-1': ['voc_crm', 'biz_systems', 'kpi'],
  'T1-A4-2': ['chat', 'task_tool', 'portal', 'dashboard'],
  'T1-A4-3': ['it_data', 'biz_systems'],
  'T1-A4-4': ['office', 'field', 'chat'],
  'T1-A4-5': ['it_data', 'dashboard'],
  'T1-A5-1': ['disclosure'],
  'T1-A5-2': ['privacy'],
  'T1-A5-3': ['culture'],
  'T1-A5-4': ['other_dept', 'eval_system', 'cross_meeting'],
  'T1-A5-5': ['issue_owner'],
  'T1-A5-6': ['exec'],
  'T1-A6-1': [],
  'T1-A6-2': ['member', 'colleague'],
  'T1-A6-3': ['dashboard', 'chat'],
  'T1-A6-4': ['field_waste'],
  'T1-A6-5': [],
  'T1-A6-6': [],
};

export const itemsOfObject = (objId: string): string[] =>
  Object.entries(itemRefs)
    .filter(([, refs]) => refs.includes(objId))
    .map(([id]) => id);

/** オブジェクトではなく、変化・制約としての条件 */
export const conditionItems = Object.entries(itemRefs)
  .filter(([, refs]) => refs.length === 0)
  .map(([id]) => id);
