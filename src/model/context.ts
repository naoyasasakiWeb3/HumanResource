import type { StateId } from './types';

/**
 * システム設計のためのコンテキスト整理。
 *
 * 【側面（aspect）の考え方】
 * 側面は、T の種類によらず使える抽象度で、「設計者が答えなければならない問いの種類」で切る。
 * 問いの種類が互いに独立で、1つでも欠けると設計の判断ができなくなるなら、その側面は必要。
 * 設計の判断が、すべていずれかの問いに落ちるなら、側面は十分。
 *
 * 【コンテキスト項目（item）の考え方】
 * 各側面の中で、組織ごとに状況が異なりうる変数。値は組織を調べて埋める（ここでは「何を想定すべきか」まで）。
 */

export type AspectId = 'A1' | 'A2' | 'A3' | 'A4' | 'A5' | 'A6';

export interface ContextAspect {
  id: AspectId;
  name: string;
  nameEn: string;
  /** 設計者が答えなければならない問い */
  question: string;
  /** この側面が扱うもの */
  scope: string;
  /** 扱わないもの（他の側面との境界） */
  excludes: string;
  /** この側面を欠くと決められなくなること（必要性の根拠） */
  ifMissing: string;
}

export const aspects: ContextAspect[] = [
  {
    id: 'A1',
    name: '主体',
    nameEn: 'Who',
    question: '誰が関わり、その人たちはどのような状態にあるか？',
    scope: '受け手（構成員）、情報の提供者・媒介者の属性。役割、責任範囲、知識、注意資源、心理状態。',
    excludes: '人と人、人と資源の間の関係やルール（→ A5）。',
    ifMissing: '誰に向けて設計するのかが決められない。同じ情報でも、受け手によって届き方が変わる。',
  },
  {
    id: 'A2',
    name: '対象',
    nameEn: 'What',
    question: '何を扱うのか。それはどのような性質のものか？',
    scope: 'T が扱う中心概念（T1 では課題の情報）。種類、判断基準、粒度、品質、観測されているか。',
    excludes: '運ぶ仕組み（→ A4）、いつ届くか（→ A3）。',
    ifMissing: '何を見せ、何を成立させるのかが決められない。',
  },
  {
    id: 'A3',
    name: '場面',
    nameEn: 'When / Where',
    question: 'どのような業務の局面・時間・場所で、その状態が生まれてほしいか？',
    scope: '業務の流れ、きっかけの型、勤務形態、時間的な制約、次の行動との近さ。',
    excludes: '使う道具（→ A4）。',
    ifMissing: '「日常業務の中で」という要求が、具体的にどの局面を指すのかが決められない。',
  },
  {
    id: 'A4',
    name: '手段・基盤',
    nameEn: 'With what',
    question: '何を使って実現し、誰が運用するのか？',
    scope: '既存の情報源、業務ツール、チャネル、データの接続性、利用者側のアクセス手段、運用リソース。',
    excludes: '使ってよいかどうかの許可（→ A5）。',
    ifMissing: '何の上に載せるのかが決められない。既存と別系統になり、日常業務から断絶する（IF-12）。',
  },
  {
    id: 'A5',
    name: '規範・力学',
    nameEn: 'Under what rules',
    question: '何が許し、何が妨げるか？',
    scope: '権限・公開範囲、法規・契約、組織文化、部門間の利害、課題の所有、経営の意思と優先度。',
    excludes: '個人の属性（→ A1）。',
    ifMissing: '技術的には実現できても、導入・運用してよいか、受け入れられるかが決められない。',
  },
  {
    id: 'A6',
    name: '時間・変化',
    nameEn: 'Over time',
    question: '時間とともに、どう変わり続けるか？',
    scope: '規模・構造・人の入れ替わり、導入からの成熟、課題の発生と消滅、外部の出来事、他の要求・施策との進行順序。',
    excludes: '一時点の状況（→ A1〜A5）。',
    ifMissing: '一時点では成立しても、維持できるかが決められない。R0 は「維持」を求めている。',
  },
];

export interface ContextItem {
  id: string;
  state: StateId;
  aspect: AspectId;
  name: string;
  /** 組織ごとに異なりうる状況（取りうる値の例） */
  variation: string;
  /** その状況が、設計の何に効くか */
  impact: string;
  /** 関連するモデル要素（u・IF・F・S・T など） */
  links: string[];
  /** 設計を大きく左右するもの */
  key?: boolean;
  /** 他の T の設計にも関わるもの */
  cross?: StateId[];
}

/** T1「課題が自分ごととして見えている」のコンテキスト */
export const contextItems: ContextItem[] = [
  // ---- A1 主体 ----
  {
    id: 'T1-A1-1',
    state: 'T1',
    aspect: 'A1',
    name: '受け手の役割と責任範囲',
    variation: '現場担当／リーダー／管理職。職種の多様さ。兼務や非正規の有無。',
    impact: '「自分ごと」の境界は責任範囲で決まる。範囲外の課題は他人ごとになる。誰に何を見せるかの出し分けが必要になる。',
    links: ['F1', 'S6'],
    key: true,
  },
  {
    id: 'T1-A1-2',
    state: 'T1',
    aspect: 'A1',
    name: '受け手と顧客・現場との接点',
    variation: '顧客と直接接する職種／接しない職種（開発・バックオフィス）。現場の様子を自分の目で見られるか。',
    impact: '接点のない人には、顧客の不満が体験として伝わらず、情報としてしか届かない。見せ方（因果の説明）が変わる。',
    links: ['S1', 'S6'],
  },
  {
    id: 'T1-A1-3',
    state: 'T1',
    aspect: 'A1',
    name: '受け手の知識とデータ・リテラシー',
    variation: '業務理解の深さ。指標を読む力。新人とベテランの差。',
    impact: '自分の行動が顧客・組織のどこに影響するか、という因果を解釈できるか。表現（用語・指標）の選び方が変わる。',
    links: ['F1'],
  },
  {
    id: 'T1-A1-4',
    state: 'T1',
    aspect: 'A1',
    name: '受け手の注意資源',
    variation: '繁忙度。すでに受け取っている情報の量。通知疲れ。',
    impact: '見せても見えない。新しい情報は、既存の流れの置き換えで入れる必要がある。',
    links: ['u1'],
    cross: ['T2'],
  },
  {
    id: 'T1-A1-5',
    state: 'T1',
    aspect: 'A1',
    name: '受け手の現在の心理状態',
    variation: '意欲的／諦め・冷笑／疲弊。過去に課題を指摘して無視された経験があるか。',
    impact: 'すでに無力感が高い組織で課題だけを見せると逆効果（IF-13）。T2・T5 が整うまで、見せ方を絞る判断が要る。',
    links: ['IF-13', 'T2', 'T5'],
    key: true,
    cross: ['T2', 'T5'],
  },
  {
    id: 'T1-A1-6',
    state: 'T1',
    aspect: 'A1',
    name: '情報の提供者と媒介者',
    variation: '顧客対応部門・営業・品質・データ部門。ベテランの暗黙知。中間管理職が情報を要約・取捨選択しているか。',
    impact: '課題の情報は現場の誰かの頭の中にある。誰が握り、誰が翻訳するかで、届く情報が変質する。',
    links: ['L1'],
  },

  // ---- A2 対象 ----
  {
    id: 'T1-A2-1',
    state: 'T1',
    aspect: 'A2',
    name: '認識させる現象の種類',
    variation: '業務のムダ・非効率／顧客の不満・声／放置された不条理・不公平。',
    impact: '3種類で、情報源も性質も、喚起される感情（S1 違和感・S2 危機感・S6 義憤）も違う。一括では設計できない。',
    links: ['S1', 'S2', 'S6'],
    key: true,
  },
  {
    id: 'T1-A2-2',
    state: 'T1',
    aspect: 'A2',
    name: '課題とみなす基準',
    variation: '組織の目的・顧客価値・価値観が明確か。誰が基準を定めるか。基準が個人任せか。',
    impact: '何をムダ・不条理と呼ぶかの基準がないと、気づきが個人ごとにばらつき、自分ごと化の方向が揃わない。基準の押し付けは非強制性（C1）に反する。',
    links: ['F1', 'C1'],
    key: true,
  },
  {
    id: 'T1-A2-3',
    state: 'T1',
    aspect: 'A2',
    name: '情報の粒度と具体性',
    variation: '全社KPIから、個別顧客の生の声、特定作業の所要時間まで。',
    impact: '自分の仕事に結びつく解像度が必要（u1 の「解像度」）。粗いと他人ごと、細かすぎると埋もれる。',
    links: ['u1', 'F1'],
  },
  {
    id: 'T1-A2-4',
    state: 'T1',
    aspect: 'A2',
    name: '情報の品質（鮮度・信頼性・偏り）',
    variation: 'リアルタイム〜月次。声の大きい顧客への偏り。誤情報。',
    impact: '古い・不正確な情報は違和感を生まない。誤った情報は誤った行動を誘発する。信頼されない情報は無視される。',
    links: ['u1'],
  },
  {
    id: 'T1-A2-5',
    state: 'T1',
    aspect: 'A2',
    name: 'まだ観測されていない課題',
    variation: 'データ化されていない暗黙のムダ。誰も記録していない不満。見えていない不条理。',
    impact: '既存データだけを可視化すると、すでに見えている課題しか見えない。現場からの申告という入口も必要になる。',
    links: ['S1', 'F1'],
  },
  {
    id: 'T1-A2-6',
    state: 'T1',
    aspect: 'A2',
    name: '課題の量と優先度',
    variation: '課題が少数か無数か。緊急度・影響度の差。',
    impact: 'すべてを見せると埋もれる。何を先に見せるかの選別基準が要る。',
    links: ['T1-A1-4'],
  },

  // ---- A3 場面 ----
  {
    id: 'T1-A3-1',
    state: 'T1',
    aspect: 'A3',
    name: '日常業務の主な局面',
    variation: '作業中／引き継ぎ／顧客対応の直後／レビュー・定例会議／1on1／振り返り。',
    impact: '要求の「日常業務の中で」を具体化する。気づきが自然に起きる局面と、情報を差し込める局面を特定する。',
    links: ['IF-12', 'L2'],
    key: true,
  },
  {
    id: 'T1-A3-2',
    state: 'T1',
    aspect: 'A3',
    name: '気づきのきっかけの型',
    variation: '自分の体験から（違和感）／提示された情報から／他者との対話から。',
    impact: '型によって設計が違う。体験由来は申告の受け皿、提示由来は表示、対話由来は場の設計になる。',
    links: ['S1', 'S6'],
  },
  {
    id: 'T1-A3-3',
    state: 'T1',
    aspect: 'A3',
    name: '勤務形態と作業環境',
    variation: 'オフィス／リモート／現場・工場・店舗など PC を使わない作業。',
    impact: 'PC 前提の可視化は、現場作業者に届かない。届ける場所と手段が変わる。',
    links: ['T1-A4-4'],
  },
  {
    id: 'T1-A3-4',
    state: 'T1',
    aspect: 'A3',
    name: '時間的な制約',
    variation: 'シフト制。繁閑・季節性。会議の頻度。非同期かリアルタイムか。',
    impact: '情報を見る時間があるか、いつなら受け止められるか。',
    links: [],
  },
  {
    id: 'T1-A3-5',
    state: 'T1',
    aspect: 'A3',
    name: '次の一歩との近さ',
    variation: '気づいた局面で、すぐ試せるか／別の場面を設けないと動けないか。',
    impact: '気づきと行動の間が空くほど、無力感に転じる。T1 の場面は T2 の場面と一体で設計する必要がある。',
    links: ['T2', 'IF-13'],
    key: true,
    cross: ['T2'],
  },

  // ---- A4 手段・基盤 ----
  {
    id: 'T1-A4-1',
    state: 'T1',
    aspect: 'A4',
    name: '既存の情報源',
    variation: '問い合わせ・VOC 管理、CRM、チケット、品質DB、ERP、BI、日報、SNS、アンケート。',
    impact: '課題の元データがどこにあり、誰が所有しているか。',
    links: ['L1'],
  },
  {
    id: 'T1-A4-2',
    state: 'T1',
    aspect: 'A4',
    name: '日常使う業務ツールとチャネル',
    variation: 'チャット、タスク管理、会議体、社内ポータル、社内報。複数が乱立しているか。',
    impact: '情報を日常の画面に統合できるか、別系統になるか。別系統だと u1 の実効値が下がる（IF-12）。',
    links: ['IF-12', 'L2', 'D1'],
    key: true,
  },
  {
    id: 'T1-A4-3',
    state: 'T1',
    aspect: 'A4',
    name: 'データの接続性と技術的制約',
    variation: 'サイロ化。形式の不統一。連携 API の有無。更新頻度。権限の連動。',
    impact: '統合の実現可能性とコスト。人手で補う範囲が決まる。',
    links: ['u1'],
  },
  {
    id: 'T1-A4-4',
    state: 'T1',
    aspect: 'A4',
    name: '利用者側のアクセス手段',
    variation: '端末（PC・モバイル・共用端末）。アカウントの付与。操作に必要なリテラシー。',
    impact: '全員に届くか。届かない層が生まれると、見える人と見えない人の格差になる。',
    links: [],
  },
  {
    id: 'T1-A4-5',
    state: 'T1',
    aspect: 'A4',
    name: '運用リソース',
    variation: '情報を整える専任者の有無。運用負荷。予算。',
    impact: '作って終わりにならず、運用し続けられるか。R0 は「維持」を求めている。',
    links: ['R0'],
    cross: ['T2', 'T3', 'T4', 'T5'],
  },

  // ---- A5 規範・力学 ----
  {
    id: 'T1-A5-1',
    state: 'T1',
    aspect: 'A5',
    name: '情報の公開範囲とアクセス権限',
    variation: '部門ごとの閲覧制限。役職による制限。機密区分。',
    impact: '見せたい人に見せられるか。権限の壁があると、課題を最もよく知る人と、解決できる人に情報が届かない。',
    links: ['L1'],
  },
  {
    id: 'T1-A5-2',
    state: 'T1',
    aspect: 'A5',
    name: '法規・契約・プライバシー',
    variation: '顧客の個人情報・取引情報の利用目的。守秘義務。個人の業務ログの扱い（監視と受け取られる懸念）。',
    impact: '顧客の声をそのまま出せない場合の、加工・匿名化の方法。',
    links: ['u1'],
  },
  {
    id: 'T1-A5-3',
    state: 'T1',
    aspect: 'A5',
    name: '組織文化：課題を見せることの意味',
    variation: '課題の可視化が歓迎される／批判や責任追及と受け取られる／都合の悪い情報が隠される。',
    impact: '可視化が「誰かの失敗の暴露」と受け取られると、情報は出ず、見えても無視される。',
    links: ['T5'],
    key: true,
    cross: ['T5'],
  },
  {
    id: 'T1-A5-4',
    state: 'T1',
    aspect: 'A5',
    name: '部門間の利害と評価制度',
    variation: '縦割り。KPI の責任範囲。他部門の課題を指摘することへの抵抗。',
    impact: '顧客の不満のように部門をまたぐ課題が、誰のものでもなくなる。',
    links: ['IF-14'],
  },
  {
    id: 'T1-A5-5',
    state: 'T1',
    aspect: 'A5',
    name: '課題の所有者',
    variation: '見えた課題を解決する権限と責任を、誰が持つか。所有者が不在・曖昧か。',
    impact: '見えても所有者がいなければ自分ごと化されず、見えた人は何もできない（T2 との接点）。',
    links: ['T2', 'L3'],
    key: true,
    cross: ['T2'],
  },
  {
    id: 'T1-A5-6',
    state: 'T1',
    aspect: 'A5',
    name: '経営の意思と優先度',
    variation: 'スポンサーの有無。投資の継続性。他の施策との競合。理念との整合。',
    impact: '本気度が伝わらないと、可視化は形だけの施策（社内報化）に終わる。',
    links: ['L1'],
    cross: ['T2', 'T3', 'T4', 'T5'],
  },

  // ---- A6 時間・変化 ----
  {
    id: 'T1-A6-1',
    state: 'T1',
    aspect: 'A6',
    name: '組織の規模と構造の変化',
    variation: '増員、再編、拠点の追加、統合。',
    impact: '情報の流れ、責任範囲、基準が変わる。固定的な設計は陳腐化する。',
    links: [],
  },
  {
    id: 'T1-A6-2',
    state: 'T1',
    aspect: 'A6',
    name: '人の入れ替わりと習熟',
    variation: '新人、異動者、退職（暗黙知の喪失）。',
    impact: '新しく来た人が課題を見えるようになるまでの立ち上がり。ベテランの暗黙知の継承。',
    links: ['T1-A1-6'],
  },
  {
    id: 'T1-A6-3',
    state: 'T1',
    aspect: 'A6',
    name: '導入からの成熟と慣れ',
    variation: '導入直後の新鮮さ → 慣れ・通知疲れ。',
    impact: '見せ続けると見えなくなる。表示の更新や、文脈に応じた出し方が要る。',
    links: ['T1-A1-4'],
  },
  {
    id: 'T1-A6-4',
    state: 'T1',
    aspect: 'A6',
    name: '課題の発生と消滅',
    variation: '解決された課題は消える。新たな課題が生まれる。市場・顧客の変化。',
    impact: '違和感は解消されると消える（B1）。新しい違和感が供給され続ける入口がないと、T1 は枯渇する。',
    links: ['B1', 'S1'],
    key: true,
  },
  {
    id: 'T1-A6-5',
    state: 'T1',
    aspect: 'A6',
    name: '外部の出来事',
    variation: '市場の急変。事故・不祥事。法改正。繁忙期。',
    impact: '危機感（S2）が急に高まる。逆に、情報どころではない状態にもなる。',
    links: ['S2'],
  },
  {
    id: 'T1-A6-6',
    state: 'T1',
    aspect: 'A6',
    name: '他の要求・施策との進行順序',
    variation: 'T2〜T5 の整備状況。他の施策の導入順。',
    impact: 'T1 だけ先に強めると無力感を招く（IF-13）。T2・T5 との導入順序とペースが、設計上の制約になる。',
    links: ['IF-13', 'T2', 'T5'],
    key: true,
    cross: ['T2', 'T5'],
  },
];

/** 必要十分性の確認(1)：T1 が成立するまでの連鎖が、どの側面に支えられているか */
export interface ChainStep {
  id: string;
  label: string;
  detail: string;
  aspects: AspectId[];
}

export const t1Chain: ChainStep[] = [
  { id: 'K1', label: '現象が実在する', detail: '現場のムダ・顧客の不満・不条理が、実際に存在し、変化している。', aspects: ['A2', 'A6'] },
  { id: 'K2', label: '捉えられる', detail: '観測・記録され、情報として扱える（許される）状態になっている。', aspects: ['A2', 'A4', 'A5'] },
  { id: 'K3', label: '届く', detail: '適切な人・局面に、日常の経路で運ばれる。', aspects: ['A3', 'A4', 'A5'] },
  { id: 'K4', label: '気づく', detail: '受け手が注意を向け、認識する。', aspects: ['A1', 'A3'] },
  { id: 'K5', label: '自分ごとになる', detail: '自分の責任・関心と結びつき、無力感に転じない。', aspects: ['A1', 'A2', 'A5'] },
];

/** 必要十分性の確認(2)：既知の失敗モードが、どの側面の想定漏れで起きるか */
export interface KnownFailure {
  id: string;
  label: string;
  /** 出典（モデル内の要素） */
  source: string;
  aspects: AspectId[];
}

export const knownFailures: KnownFailure[] = [
  { id: 'X1', label: '情報が社内報など別系統で届き、日常業務と断絶する', source: 'IF-12／D1', aspects: ['A3', 'A4'] },
  { id: 'X2', label: '課題は見えるが、動けず、無力感が溜まる', source: 'IF-13／D7', aspects: ['A1', 'A3', 'A5', 'A6'] },
  { id: 'X3', label: '講話・発信だけで、日常の中に課題が現れない', source: '講話・社内報型シナリオ', aspects: ['A3', 'A4', 'A5'] },
  { id: 'X4', label: '解消された違和感が消え、点火源が枯渇する', source: 'B1 違和感消費ループ', aspects: ['A2', 'A6'] },
  { id: 'X5', label: '課題の可視化が責任追及と受け取られ、情報が出ない', source: 'T5／D5', aspects: ['A1', 'A5'] },
  { id: 'X6', label: '部門をまたぐ課題が、誰のものでもなくなる', source: 'IF-14', aspects: ['A5'] },
  { id: 'X7', label: '情報が多すぎて埋もれ、慣れて見えなくなる', source: '注意資源の限界', aspects: ['A1', 'A2', 'A6'] },
  { id: 'X8', label: '基準が個人任せで、気づきの方向が揃わない', source: 'F1 意味づけ', aspects: ['A2', 'A5'] },
];

export const contextOf = (state: StateId) => contextItems.filter((c) => c.state === state);
export const aspectOf = (id: AspectId) => aspects.find((a) => a.id === id)!;

/** 着手状況（T ごと） */
export const contextProgress: Record<StateId, 'done' | 'todo'> = {
  T1: 'done',
  T2: 'todo',
  T3: 'todo',
  T4: 'todo',
  T5: 'todo',
  T6: 'todo',
  T7: 'todo',
  T8: 'todo',
};
