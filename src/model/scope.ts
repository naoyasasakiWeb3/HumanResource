import { controlSceneLinks } from './controls';
import type { ControlId, LinkStrength, RequirementId, SceneId, StateId } from './types';

/** 大目的：本システムが存在する理由 */
export const grandPurpose = {
  context: '企業の価値の源泉が、機械や設備から「人」へ移ってきている。',
  purpose:
    '働く人が、指示を待たずに自ら課題を見つけ、小さく試し続ける。この状態を、号令や広報の熱量に頼らず、組織の仕組みとして持続的に生み出す。',
  approach:
    '人の意識・心理そのものは制御対象にしない。人を取り巻く「環境・情報・権限・評価」を設計し、人が能動的になれる「状態」が結果として成立する条件を整える。',
};

/** 人を制御対象にしない理由 */
export const whyNotControlPeople = [
  {
    title: '内発的動機が損なわれる',
    text: '人を直接動かそうとすると（命令・ノルマ）、やらされ感が生まれ、自律・創造（S8）が最初に死ぬ。アンダーマイニング効果。',
    ref: 'C1 非強制性',
  },
  {
    title: '内部状態は外から書き換えられない',
    text: '10の能動シーンは本人の内部状態量 x。外部から操作できるのは、それを取り巻く環境側の操作量 u だけである。',
    ref: 'x と u の分離',
  },
  {
    title: '一方向の入力は熱散逸する',
    text: '講話・社内報のように情報（u1）だけを入れても、動ける余地（u2・u3）と結果の返り（u4）がなければ、点火しても持続へ移らない。',
    ref: 'ハンドオーバー設計',
  },
];

/** スコープ外（このモデルでは扱わない／やらないこと） */
export const outOfScope = [
  '人の価値観・性格・「やる気」そのものを直接変える（意識改革の号令）',
  '命令・ノルマ・義務化による行動の強制（C1 に反する）',
  '危機感（S2）・承認（S3）・期待への重圧（S4）への依存（長期化で疲弊・評価ハック・自律性の剥奪を招くため上限を管理する）',
];

export type { StateId };

/** システム要求 T の検証基準（仮置き）。検証指標（0..1）の直近12週平均がこの値以上なら充足。実データで較正する。 */
export const STATE_THRESHOLD = 0.5;

export interface TargetState {
  id: StateId;
  name: string;
  /** システム要求文（shall 文）。「〜な状態が成立していること」の形で書く */
  statement: string;
  /** 人がどのような状態か（平易な説明） */
  definition: string;
  /** なぜ目的達成に必要か */
  why: string;
  /** この要求（アプローチ）が働きかける、能動時の感情状態 S（仮説） */
  scenes: SceneId[];
  /** この要求が損なわれないよう守る制約 */
  guards: RequirementId[];
  /** シミュレーション上の検証指標（環境側の量のみで算出。S は参照しない） */
  indicator: string;
  /** 図などに出す短い指標名 */
  indicatorShort: string;
  /** 現場で測る場合の観測指標（例） */
  observables: string[];
  /** 知覚ベースで測る場合のサーベイ項目（例） */
  perception: string;
}

/**
 * 最上位目的 R0 を達成するための、システム要求（人が置かれる状態）T1〜T8。
 * 「T を整えれば、能動行動時の感情状態 S が起き、R0 が満たされる」は設計上の仮説であり、
 * T の検証（built right）とは別に、R0 と S による妥当性確認（right system）で確かめる。
 */
export const targetStates: TargetState[] = [
  {
    id: 'T1',
    name: '課題が自分ごととして見えている',
    statement: '構成員が、現場のムダ・顧客の不満・放置された不条理を、日常業務の中で自分ごととして認識できる状態が成立していること。',
    definition: '現場のムダ・顧客の不満・放置された不条理が日常業務の中で見え、「自分に関係がある」と感じている。',
    why: '行動の起点（点火）がなければ何も始まらない。違和感や放置された不条理が見えて初めて、試す動機が生まれる。危機感も課題が見えることに伴って現れるが、長期化すると疲弊に転じるため、T1 が狙う感情ではなく上限を管理する。',
    scenes: ['S1', 'S6'],
    guards: [],
    indicator: '実効 u1（情報が日常業務に届いた度合い）＝ u1 ×（0.35 + 0.65 × 業務統合度）',
    indicatorShort: '実効 u1（情報の到達度）',
    observables: ['業務ツール内で顧客指標・現場課題を見た人の割合', '社内報など別経路でしか届かない情報の割合（少ないほど良い）'],
    perception: '「現場のムダや顧客の声が、日常の仕事の中で自分に見えている」',
  },
  {
    id: 'T2',
    name: '最初の一歩を踏み出せる',
    statement: '構成員が、承認も大きな工数も要さず、使える時間と予算の余白の範囲で、最初の一歩を踏み出せる状態が成立していること。',
    definition: '試すのに承認も大きな工数も要らず、使える時間と予算の余白がある。',
    why: '課題が見えても動けないと、無力感（学習性無力感）に変わる。見えることと動けることは同時に満たす必要がある。',
    scenes: [],
    guards: [],
    indicator: '実効 u3 ×（0.3 + 0.7 × u2）',
    indicatorShort: '実効 u3 ×（0.3 + 0.7 × u2）',
    observables: ['思い立ってから着手（実験宣言）までのリードタイム', '承認なしで使える時間・予算枠の残量と利用率'],
    perception: '「思いついたことを、許可を待たずにすぐ試せる」',
  },
  {
    id: 'T3',
    name: '自分で決めて試している感覚',
    statement: '構成員が、指示ではなく自分の裁量とアイデアで試していると感じられる状態が成立していること。',
    definition: '誰かの指示ではなく、自分の裁量とアイデアで試している。試すこと自体が面白い。',
    why: '最も減衰しにくい内発エネルギー。外部エネルギーなしで循環を続ける持続の核であり、強制された瞬間に失われる。',
    scenes: ['S8', 'S5'],
    guards: ['C1'],
    indicator: '実効 u3 ×（1 − 0.8 × ノルマ化）×（1 − 0.6 × 上長が正解を出す度合い）',
    indicatorShort: '実効 u3 ×（1−ノルマ化）×（1−正解提示）',
    observables: ['自分の発案で始めた実験の割合（指示起点でない）', 'ノルマ化の有無／上長が先に答えを出した相談の割合（少ないほど良い）'],
    perception: '「自分の判断とアイデアで試している（やらされていない）」',
  },
  {
    id: 'T4',
    name: '結果が速く返り、手応えがある',
    statement: '構成員の行動の結果が、遅延なく本人に返り、手応えとして実感できる状態が成立していること。',
    definition: '行動の結果（工数削減・顧客の反応・感謝）がすぐ本人に返り、「できた」「役に立った」と実感できる。',
    why: '有能感（S7）と貢献（S9）が次の挑戦を呼ぶ自己強化ループの燃料。遅延が大きいと行動と結果が結びつかず、ループが切れる。',
    scenes: ['S7', 'S9'],
    guards: ['C2', 'C3'],
    indicator: 'u4 × 帰属（遅延が長いほど減衰）×（1 − 0.7 × 形骸化）',
    indicatorShort: 'u4 × 帰属（遅延）×（1−形骸化）',
    observables: ['行動から結果・反応が本人に返るまでの時間', '件数合わせになっている報告の割合（少ないほど良い）'],
    perception: '「やったことの結果がすぐ分かり、手応えがある」',
  },
  {
    id: 'T5',
    name: '失敗しても安全で、仲間がいる',
    statement: '構成員が、失敗してもペナルティを受けず学習として扱われ、相談・称賛を交わせる仲間がいる状態が成立していること。',
    definition: '失敗してもペナルティではなく学習データとして扱われ、相談・称賛を交わせる仲間がいる。',
    why: '行動には失敗が伴う。失敗コストを吸収する心理的ダンパーがなければ、人は最初の一歩を引っ込める。',
    scenes: ['S10'],
    guards: ['C1', 'C3'],
    indicator: '環境が与える心理的安全性 ＝ 0.2 + 0.3×実効u5 + 0.2×ガードレール明文化 + 0.3×学習ベース評価 − 0.3×失敗時介入',
    indicatorShort: '環境が与える心理的安全性',
    observables: ['失敗した実験に上長が介入・是正計画を求めた率（低いほど良い）', '失敗の学びが共有・称賛された件数', '心理的安全性サーベイ'],
    perception: '「失敗しても責められず、仲間に相談できる」',
  },
  {
    id: 'T6',
    name: '直し方に手が届き、少し難しい',
    statement:
      '構成員が、目の前の課題の直し方・確かめ方に手が届き、今の自分より少し難しい課題に自分のペースで取り組め、その難易度が習熟に合わせて上がっていく状態が成立していること。',
    definition: '課題の直し方や確かめ方が分かり、今の力量より少し難しいことに、自分のペースで取り組める。できるようになると、次はもう一段難しいものに進める。',
    why: '課題が見えて動けても、直し方を知らなければ行動にならない。手応え（S7）は易しすぎても難しすぎても生まれず、難易度が上がらないと消える。探究（S5）も、確かめ方に手が届いて初めて続く。T1〜T5 のどれにも、能力と難易度の適合は含まれていなかった。',
    scenes: ['S7', 'S5'],
    guards: [],
    indicator:
      '実効 u2 ×（1 − 0.5 × 上長が正解を出す度合い）×（0.45 + 0.55 × u4 × 帰属（遅延）×（0.4 + 0.6 × 学習ベース評価））。係数は仮置き。',
    indicatorShort: 'u2×（1−正解提示）× 結果の返り',
    observables: [
      '課題に対して、最初の確かめ方をその場で示せた人の割合',
      '取り組んだ課題の難易度が、本人の過去の試行より上がっている割合',
      '上長が正解を先に出した相談の割合（少ないほど良い）',
    ],
    perception: '「直し方が分かり、少し難しいことに自分のペースで取り組めている」',
  },
  {
    id: 'T7',
    name: '負荷が持続可能で、断れる',
    statement:
      '構成員が、余白を超えて行動や貢献を求められず、危機の訴求や使命の要請を断れ、負荷が持続可能で疲弊しない状態が成立していること。',
    definition: '試すことや貢献することが、使える余白の範囲に収まっている。断ることができ、危機感や使命感で際限なく求められない。その結果、疲れ切らずに続けられる。',
    why: 'R0 は行動の「維持」を求めている。危機感（S2）・是正（S6）・貢献（S9）は、断れず余白を超えると疲弊に転じ、持続が切れる。見えて動けて手応えがあっても、負荷が持続可能でなければ R0 は満たされない。T1〜T5 のどれにも、この状態は含まれていなかった。',
    scenes: [],
    guards: ['C1'],
    indicator: '（1 − ノルマ化）×（0.35 + 0.65 × 実効 u3）。係数は仮置き。危機の訴求が常態化している度合いは、環境側の変数がまだないため入っていない。',
    indicatorShort: '（1−ノルマ化）× 実効 u3',
    observables: [
      '確保された実験枠を超えて、改善や貢献を求められた件数（少ないほど良い）',
      '余白を超える依頼を断ったことが、評価や関係の不利益になっていないこと',
      '負荷の高い期間のあとに、回復の余白が残っている週の割合',
    ],
    perception: '「余白を超えて求められず、断ることができ、疲れ切らずに続けられる」',
  },
  {
    id: 'T8',
    name: '試した結果から、次の課題が見つかる',
    statement:
      '構成員が、試した結果を振り返る機会と余白を持ち、上がった自分の基準・返ってきた反応・仲間の試行から、次の課題や問いを自分で見つけ、すぐ次の試行へつなげられる状態が成立していること。',
    definition:
      '試したあとに、結果を振り返る機会と時間がある。上達して上がった自分の基準や、返ってきた反応、仲間の試行から、次に取り組む課題や問いが自分で見つかり、そのまま次の試行に移れる。',
    why: '行動の結果が次の課題の発見につながらないと、点火源は行動で消費されて減るだけで（B1・X4）、課題は環境が見せるもの（u1）にしか頼れない。大目的の「自ら課題を見つけ、小さく試し続ける」は、試した結果から次の課題が生まれ、輪が閉じることで持続する。T1〜T7 のどれにも、この通り道は含まれていなかった（T1.5.1 は外から課題が入る入口、T6.4.2 は同じ題材の次の難易度にとどまる）。',
    scenes: [],
    guards: ['C1', 'C3'],
    indicator:
      'u4 × 帰属（遅延）×（0.4 + 0.6 × 学習ベース評価）×（0.4 + 0.6 × 実効 u5）×（1 − 0.5 × 上長が正解を出す度合い）×（1 − 0.5 × 形骸化）×（1 − 0.8 × ノルマ化）。係数は仮置き。振り返りの余白（実効 u3）は、T2・T7 の葉への依存として扱い、指標には入れていない。',
    indicatorShort: '結果の返り × 問いで返す対話（u5）',
    observables: [
      '振り返りから、次の実験宣言が生まれた割合',
      '次の実験の題材が、自分の過去の試行・返ってきた反応・仲間の試行から来ている割合',
      '試行の区切りに、振り返りの時間が取れている割合',
    ],
    perception: '「試してみると、次に気になることが自分で見つかる」',
  },
];

/** シーンの扱い方（スコープ）：システムが何に頼り、何を上限管理するか */
export type SceneScope = 'main' | 'assist' | 'limit';

export const sceneScopeLabel: Record<SceneScope, { name: string; desc: string }> = {
  main: { name: '主役', desc: 'ゴールデンルート（点火 → 増幅 → 持続）で意図的に駆動するシーン' },
  assist: { name: '補助', desc: '起きれば効くが、依存しない。阻害しないことを守る' },
  limit: { name: '上限管理', desc: '点火に使えるが、過剰・長期化すると逆効果になるため上限を管理する' },
};

export const sceneScope: Record<SceneId, { scope: SceneScope; note: string }> = {
  S1: { scope: 'main', note: '点火。日常のペインを3行メモで即座に試せるようにして発火させる。' },
  S8: { scope: 'main', note: '増幅。ガードレール付きの実験枠で、点火のエネルギーを自律へ移す。' },
  S7: { scope: 'main', note: '持続。低遅延のフィードバックで「できた」を返す。' },
  S9: { scope: 'main', note: '持続。顧客・同僚の反応を日常の業務ツール上で返す。' },
  S5: { scope: 'assist', note: '未知の問いは点火にも持続にもなるが、意図的には設計しない。裁量があれば自然に生まれる。' },
  S6: { scope: 'assist', note: '義憤は強いが偶発的。顧客の声を可視化（u1）すれば発火しうる。' },
  S10: { scope: 'assist', note: '個人のエネルギー低下を相互補完する。関係性（u5）の副産物として育てる。' },
  S2: { scope: 'limit', note: '長期化すると疲弊・萎縮に転じる。裁量が伴わない危機感は入力しない。' },
  S3: { scope: 'limit', note: '過度になると評価ハック（グッドハート）を生む。回数・ランキングでは与えない。' },
  S4: { scope: 'limit', note: '重圧になると自律性を奪う。期待は伝えても、結果を縛らない。' },
};

/**
 * 上限管理つきで T が働きかけるシーン。T が積極的に狙う感情ではない（過剰になると逆効果のため）。
 * これにより、10シーンすべてがいずれかの T に接続される。
 */
export interface GuardedSceneLink {
  scene: SceneId;
  state: StateId;
  note: string;
}

export const guardedSceneLinks: GuardedSceneLink[] = [
  {
    scene: 'S2',
    state: 'T1',
    note: '危機感は、課題が見えること（T1）に伴って現れる。ただし長期化すると疲弊・萎縮に転じるため、T1 が積極的に狙う感情ではなく、上限を管理する。上限の中身は T7.3（危機の訴求が常態化しない・終わったら降ろす）の葉が持つ。',
  },
  {
    scene: 'S3',
    state: 'T4',
    note: '承認は、結果が速く返る手応え（T4）に伴って現れる。ただし過剰だと評価ハックを生むため、T4 が積極的に狙う感情ではなく、上限を管理する。',
  },
  {
    scene: 'S4',
    state: 'T5',
    note: '期待への応答は、信頼して任せられる関係（T5）の上に成り立つ。ただし重圧になると自律を奪うため、T5 が積極的に狙う感情ではなく、上限を管理する。',
  },
];

/** あるシーンがどの T に、どの関わり方で接続されているか */
export function statesOfScene(id: SceneId): { state: StateId; kind: 'core' | 'guarded' }[] {
  return [
    ...targetStates.filter((t) => t.scenes.includes(id)).map((t) => ({ state: t.id, kind: 'core' as const })),
    ...guardedSceneLinks.filter((g) => g.scene === id).map((g) => ({ state: g.state, kind: 'guarded' as const })),
  ];
}

/**
 * 制御対象 u と システム要求 T の因果リンク。
 * 強度 2 ＝ 直接（u が T の検証指標を直接決める）／強度 1 ＝ 間接（T が働きかける S を、u が駆動する）
 */
export interface StateLink {
  control: ControlId;
  state: StateId;
  strength: LinkStrength;
  /** direct: 指標を直接決める / matrix: u×S マトリクスを介する間接 / latent: 潜在状態を介する間接 / leaf: 葉の依存を介する間接 / both: direct かつ matrix */
  basis: 'direct' | 'matrix' | 'latent' | 'leaf' | 'both';
  rationale: string;
}

/** 検証指標（stateIndicators）の定義式に現れる操作量 */
const directLinks: { control: ControlId; state: StateId; rationale: string }[] = [
  { control: 'u1', state: 'T1', rationale: '指標そのもの：情報が日常業務に届いた度合い（別系統だと IF-12 で減衰）。' },
  { control: 'u2', state: 'T2', rationale: '指標の項：着手にかかる手間・承認工数の低さ。' },
  { control: 'u3', state: 'T2', rationale: '指標の項：承認なしで使える時間・予算の余白（失敗時介入があると IF-34 で減衰）。' },
  { control: 'u3', state: 'T3', rationale: '指標の主項：自分で決められる裁量（ノルマ化・正解提示があると減衰）。' },
  { control: 'u4', state: 'T4', rationale: '指標の主項：返ってくるフィードバック（遅延・形骸化で減衰）。' },
  { control: 'u5', state: 'T5', rationale: '指標の項：問いで返す対話と、称賛・相談が循環する関係性。' },
  { control: 'u2', state: 'T6', rationale: '指標の項：最初に確かめる手順が、着手の形式として届いている度合い（正解を先に出されると減衰）。' },
  { control: 'u4', state: 'T6', rationale: '指標の項：結果が帰属できる形で返り、習熟と次の難易度を判断できる度合い（遅延で減衰、学習評価で底上げ）。' },
  { control: 'u3', state: 'T7', rationale: '指標の項：使える余白。ノルマ化されると、余白があっても負荷は持続可能でなくなる。' },
  { control: 'u4', state: 'T8', rationale: '指標の主項：結果が帰属できる形で返り、失敗も学びとして評価される度合い。次の課題の手がかり（上がった基準・反応）になる（遅延で減衰、形骸化すると振り返りが報告の作業になる）。' },
  { control: 'u5', state: 'T8', rationale: '指標の項：次の一手を上長が先に決めず、問いで返す対話（定例・1on1）。正解を出されると、次の課題を自分で見つける余地がなくなる。' },
];

/**
 * 葉の依存を介した間接の因果。T が S を持たない（通り道の T）とき、u×S マトリクスからは導けないため、ここに書く。
 * T の葉が別の T の葉に依存し（decomposition.ts の dependsOn）、その葉を u が満たす、というつながり。
 */
const leafLinks: { control: ControlId; state: StateId; rationale: string }[] = [
  { control: 'u1', state: 'T8', rationale: '顧客・同僚の反応が記録・集約され（T1.1.2）、見つけた課題が記録として残る（T1.1.1）ことに依存する（T8.2.2・T8.4.2）。' },
  { control: 'u2', state: 'T8', rationale: '振り返りの場から、そのまま次の宣言ができる（T2.1.1・T2.2.1 に依存：T8.4.1）。宣言の手間が大きいと、見つけた課題が次の試行につながらない。' },
  { control: 'u3', state: 'T8', rationale: '振り返りの時間が、余白の中に確保されている（T2.4.1・T7.1.1 に依存：T8.1.2）。余白が無いと、試し終わってそのまま次の業務に流れる。' },
];

/** 潜在状態（無力感・信頼）を介した間接の因果。u×S マトリクスには現れない。 */
const latentLinks: { control: ControlId; state: StateId; rationale: string }[] = [
  { control: 'u4', state: 'T5', rationale: '結果が返ると「動いても無駄」という無力感が解け、安心して試せるようになる。' },
  { control: 'u3', state: 'T5', rationale: '着手できる実感があると、課題が見えても何もできない無力感に陥りにくい。' },
];

const controlOrder: ControlId[] = ['u1', 'u2', 'u3', 'u4', 'u5'];

function buildStateLinks(): StateLink[] {
  const map = new Map<string, StateLink>();
  const key = (c: ControlId, st: StateId) => `${c}>${st}`;

  for (const l of directLinks) map.set(key(l.control, l.state), { ...l, strength: 2, basis: 'direct' });

  for (const t of targetStates) {
    for (const c of controlOrder) {
      const links = controlSceneLinks.filter((l) => l.control === c && t.scenes.includes(l.scene));
      if (links.length === 0) continue;
      const text = `u×S：${links.map((l) => `${l.scene}${l.strength === 2 ? '◎' : '○'}`).join('・')} を駆動（T が働きかける S）`;
      const cur = map.get(key(c, t.id));
      if (cur) map.set(key(c, t.id), { ...cur, basis: 'both', rationale: `${cur.rationale}／${text}` });
      else map.set(key(c, t.id), { control: c, state: t.id, strength: 1, basis: 'matrix', rationale: `間接。${text}` });
    }
  }
  for (const l of latentLinks) {
    const cur = map.get(key(l.control, l.state));
    if (cur) map.set(key(l.control, l.state), { ...cur, rationale: `${cur.rationale}／${l.rationale}` });
    else map.set(key(l.control, l.state), { ...l, strength: 1, basis: 'latent', rationale: `間接。${l.rationale}` });
  }
  for (const l of leafLinks) {
    const cur = map.get(key(l.control, l.state));
    if (cur) map.set(key(l.control, l.state), { ...cur, rationale: `${cur.rationale}／${l.rationale}` });
    else map.set(key(l.control, l.state), { ...l, strength: 1, basis: 'leaf', rationale: `間接（葉の依存）。${l.rationale}` });
  }
  return [...map.values()].sort(
    (a, b) => controlOrder.indexOf(a.control) - controlOrder.indexOf(b.control) || a.state.localeCompare(b.state),
  );
}

export const stateLinks: StateLink[] = buildStateLinks();

/** 目標状態を損なう要因（設計ミスによる負の干渉）。制約 C・インターフェース IF に対応する。 */
export interface Disturbance {
  id: string;
  label: string;
  ref: string;
  states: StateId[];
  mechanism: string;
}

export const disturbances: Disturbance[] = [
  {
    id: 'D1',
    label: '情報が業務と別系統で届く',
    ref: 'IF-12（L1×L2）',
    states: ['T1'],
    mechanism: '理念・顧客の声が社内報など別チャネルにあり、日常業務の中で違和感に変換されない。u1 の実効値が下がる。',
  },
  {
    id: 'D2',
    label: 'トリガーのノルマ化・義務化',
    ref: 'C1 非強制性',
    states: ['T3', 'T7'],
    mechanism: '自分で決めている感覚が失われ、S8（自律）が抑圧される。件数は出ても内発動機は即死し、余白を超えた負荷になって持続が切れる。',
  },
  {
    id: 'D3',
    label: 'フィードバックの遅延',
    ref: 'C2 低遅延',
    states: ['T4', 'T8'],
    mechanism: '半期評価のように遅いと、行動と結果の対応が切れ、有能感・貢献への強化が届かない。結果から次の課題を見つける手がかりも、試した時点から遠ざかって失われる。',
  },
  {
    id: 'D4',
    label: '回数KPI化による形骸化',
    ref: 'C3 自己修復性／IF-14・IF-24',
    states: ['T4', 'T8'],
    mechanism: '数字合わせのためのフィードバックになり、本来の手応えが意味を失う（グッドハートの法則）。振り返りも件数を報告する作業になり、次の問いが出なくなる。',
  },
  {
    id: 'D5',
    label: '失敗時の上長介入・減点評価',
    ref: 'IF-34（L3×L4）／IF-24',
    states: ['T3', 'T5'],
    mechanism: '権限委譲しても失敗の瞬間に介入すると、信頼が破綻して自律感も失われる。',
  },
  {
    id: 'D6',
    label: '上長が「正解」を出し続ける',
    ref: 'u5 失敗モード',
    states: ['T3', 'T8'],
    mechanism: '自分で考える必要がなくなり、S8 が育たず指示待ちに収束する。次に何をするかも上長が決めるため、試した結果から次の課題を自分で見つける余地がなくなる。',
  },
  {
    id: 'D7',
    label: '課題は見えるが動けない（T1 > T2）',
    ref: 'IF-13（L1×L3）',
    states: ['T1', 'T2'],
    mechanism: '見えるのに何もできない状態が続くと、学習性無力感が蓄積する。T1 を先に強めて T2 が追いつかないと起きる（T5 の要求文には含まれないため、T1・T2 の側に置く）。',
  },
  {
    id: 'D8',
    label: '直し方が届かず、正解だけが渡される',
    ref: 'D6／T6',
    states: ['T6'],
    mechanism: '上長が正解を出し続けると、確かめ方を自分で持つ余地がなくなり、難易度も本人の習熟に合わせて上がらない。',
  },
  {
    id: 'D9',
    label: '余白を超える負荷を、断れない',
    ref: 'C1／T7',
    states: ['T7'],
    mechanism: '危機の常態化や、使命を理由にした際限ない要請は、余白を超えて疲弊させ、R0 の「維持」を切る。危機訴求の強さ自体は、まだ環境側の変数としてモデルにない。',
  },
];
