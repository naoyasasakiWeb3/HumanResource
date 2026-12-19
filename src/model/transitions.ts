import type { SceneId } from './types';

/**
 * 感情状態 S の遷移パターン（仮説）。
 *
 * S は人の内側の状態で、外から直接操作できない。ここに置くのは「どの S から、どの順で、どの S へ移るか」の仮説である。
 * いまのモデルの因果ループ（loops.ts の R1〜R5・B1〜B4）は、どれも1つの S が能動行動 A を強めて A に戻る輪で、
 * S から S への遷移は持たない。シミュレーションの点火→持続のハンドオーバー（src/sim/engine.ts）も、行動の総量が
 * S7・S8・S10 を育てる式で、どの S から来た行動かは区別しない。
 *
 * ここの遷移は、ループ・シミュレーション・S と T の定義には反映していない（すべて暫定の仮説）。
 * この遷移を要求 T と照らし合わせ、足りなかったものを要求の側に足した：輪の戻り道（再点火 TP-RI1・TP-RI3・TP-RI4、逆流 TP-EX10）を
 * 支える T8、自分で決める範囲が広がる条件（TP-CY1）の葉 T2.3.4、申告・引き渡した課題の行方が本人に返る葉 T4.2.5（TP-HO3・TP-RI3・TP-EX8）。
 * 危機感 S2 は、T1 の上限管理つきのリンクに直した（TP-HO5・TP-EX2）。
 *
 * どの状態 T の遷移がこれらの感情の遷移を成り立たせるかの仮説は、stateTransitions.ts（状態の遷移 TT）に置く。
 */

/* ------------------------------------------------------------------ */
/* 型                                                                    */
/* ------------------------------------------------------------------ */

/** 群：移行・循環・再点火・回復・伝播・逆流 */
export type TransitionGroupId = 'handover' | 'cycle' | 'reignition' | 'recovery' | 'propagation' | 'exit';

type GroupCode = 'HO' | 'CY' | 'RI' | 'RC' | 'PR' | 'EX';

/** 遷移の ID。既存の ID（R1〜R5・B1〜B4・S-1〜S-9・K1〜K14 など）と混ざらないよう TP- で始める */
export type TransitionId = `TP-${GroupCode}${number}`;

export interface TransitionGroup {
  id: TransitionGroupId;
  /** 群の ID（「辿る」での要素のキー）。遷移の ID はこれに番号を付けたもの */
  code: `TP-${GroupCode}`;
  name: string;
  /** 一行の要約 */
  summary: string;
  description: string;
  /** 群として既存要素と持つ関係 */
  relations?: TransitionRelation[];
}

/** 伝播のときの、誰の内側の状態か */
export type TransitionHolder = 'Aさん' | 'Bさん' | '個々' | 'チーム';

/**
 * 道筋の一歩。
 * scene: 感情状態 S（複数なら同時に起きている）
 * node : ループ図（loops.ts の loopNodes）の既存の節。無力感 H・疲弊 fatigue・失敗 fail・形骸化 G・フィードバック FB など。
 *        label はこの遷移での呼び方（例：形骸化 G を「評価ハック」と呼ぶ）
 * label: モデルに節が無い経由点・行き先（結果のラベル）。新しい節は作らない
 */
export type TransitionStep =
  | { kind: 'scene'; scenes: SceneId[]; who?: TransitionHolder }
  | { kind: 'node'; node: string; label?: string }
  | { kind: 'label'; label: string };

/**
 * 遷移と既存要素の関係の種類。
 * describes   : 既存の記述（注記・説明文・ループ図の矢印）に、同じことが書かれている（一部を含む）。遷移の要素としては無い
 * composes    : 既存の要素をつなげれば辿れる。遷移としては無い
 * approximates: 近い式がある。ただし、どの S から来たかは区別しない
 * scope       : S の扱いの区分（主役・補助・上限管理）と、上限管理のリンク
 * requirement : 要求 T が、この遷移が起きる条件を述べている
 * supports    : この遷移を支える側・逆流を防ぐ側
 * opposes     : この遷移に逆らって働く側
 * risk        : 既存のリスク（阻害・過剰のとき）・阻害要因・ループに書かれている（逆流）
 * issue       : 論点
 */
export type TransitionRelationKind =
  | 'describes'
  | 'composes'
  | 'approximates'
  | 'scope'
  | 'requirement'
  | 'supports'
  | 'opposes'
  | 'risk'
  | 'issue';

export interface TransitionRelation {
  /** 関係する既存要素の ID（S・T・R・ループ・ループ図の節・D・IF・u・W・OI）か、transitionExternalRefs のキー */
  ref: string;
  kind: TransitionRelationKind;
  /** それがどういう関係か */
  note: string;
}

export interface EmotionTransition {
  id: TransitionId;
  group: TransitionGroupId;
  name: string;
  /** 道筋（2歩以上） */
  path: TransitionStep[];
  /** 移ったあとに降ろす S（外発の入口） */
  release?: SceneId[];
  /** 移ったあとも続く S */
  keeps?: SceneId[];
  /** 逆流で失う S（意味が消えるものを含む） */
  loses?: SceneId[];
  /** 人をまたぐ遷移か（伝播） */
  crossPerson: boolean;
  /** 起きていること（人の内側の状態として、1〜2文） */
  what: string;
  /** 既存要素との関係 */
  relations: TransitionRelation[];
  /** 仮説（暫定）。モデルの他の部分には反映していない */
  status: 'provisional';
}

/* ------------------------------------------------------------------ */
/* 値                                                                    */
/* ------------------------------------------------------------------ */

export const TRANSITION_STATUS_NOTE =
  '仮説（暫定）。どの S から、どの順で、どの S へ移るかの見立てで、因果ループ・シミュレーション・S と T の定義には反映していない。';

export const transitionRelationKindLabel: Record<TransitionRelationKind, string> = {
  describes: '記述がある',
  composes: 'つなげれば辿れる',
  approximates: '近い式がある',
  scope: '扱いの区分',
  requirement: '要求 T が条件を述べる',
  supports: '支える・防ぐ側',
  opposes: '逆に働く側',
  risk: '既存のリスク・阻害要因',
  issue: '論点',
};

/** モデルの要素ではない（ID を持たない）が、遷移や論点が関係を持つ既存の箇所 */
export const transitionExternalRefs = {
  'sim:handover': {
    name: 'シミュレーションの点火→持続のハンドオーバー',
    where: 'src/sim/engine.ts：行動の総量 action が、S7・S8・S10 の駆動に加わる式（どの S から来た行動かは区別しない）',
  },
  grandPurpose: {
    name: '大目的',
    where: 'src/model/scope.ts の grandPurpose：働く人が、指示を待たずに自ら課題を見つけ、小さく試し続ける。この状態を、組織の仕組みとして持続的に生み出す。',
  },
} as const satisfies Record<string, { name: string; where: string }>;

export type TransitionExternalRef = keyof typeof transitionExternalRefs;

export const transitionGroups: TransitionGroup[] = [
  {
    id: 'handover',
    code: 'TP-HO',
    name: '移行',
    summary: '点火 → 持続。外発の入口は降ろす',
    description:
      '点火に強い感情状態から、持続に強い感情状態（有能感 S7・自律 S8・貢献 S9）へ移る遷移。危機感 S2・承認 S3・期待 S4 のように外発に近い入口は、移ったあとに降ろす（release）。降ろされないまま続くと、逆流（TP-EX2〜TP-EX4）になりうる。',
  },
  {
    id: 'cycle',
    code: 'TP-CY',
    name: '循環',
    summary: '持続の中の好循環',
    description:
      '持続に強い感情状態どうしが、互いを強める遷移。いまの因果ループ R1・R2・R4 は、それぞれ1つの S が能動行動 A を強めて A に戻る輪で、S どうしは A を介してしかつながっていない。',
  },
  {
    id: 'reignition',
    code: 'TP-RI',
    name: '再点火',
    summary: '持続から、次の課題を自分で見つける。輪を閉じる',
    description:
      '持続の中から、次の違和感や問いが内側に立ち上がる遷移。点火から持続への輪を閉じる。ループ図の違和感ストック（pain）には、減る向きの入り（A → pain）しかない。再点火が無いと、課題は u1（環境が見せる）からしか補充されない。',
    relations: [
      { ref: 'pain', kind: 'describes', note: '違和感ストックへの入りは A → pain（−）だけで、増える経路が無い。再点火の遷移は、この節を通らず S1・S5・S6 に直接入る形で置いている。' },
      { ref: 'B1', kind: 'opposes', note: '違和感消費ループ：行動で違和感が解消されると点火源が減る。再点火は、これと逆向きに点火源を内側から補う。' },
      { ref: 'u1', kind: 'describes', note: 'ループ図で S1 に入る増える向きの経路は、u1 → S1 と pain → S1。pain は減るだけなので、いまのモデルで課題を補充する入口は u1（環境が見せる）だけ。' },
    ],
  },
  {
    id: 'recovery',
    code: 'TP-RC',
    name: '回復',
    summary: '落ちても輪に戻る',
    description:
      '失敗・無力感・疲弊といった、輪から落ちかけた状態から、持続や点火の感情状態に戻る遷移。ループ図で、失敗・無力感・疲弊は能動行動 A を減らす向きの節である。無力感は u3（裁量）と R5（手応え）で減るが、失敗と疲弊を減らす矢印は無い。この3つの節から S に向かう、増える向きの矢印も無い。',
    relations: [{ ref: 'R5', kind: 'describes', note: '自己効力回復ループ（A → FB → H → A）。落ちかけた状態から抜ける輪は、ループ図ではこれだけ（ほかに u3 → H（−）の矢印がある）。' }],
  },
  {
    id: 'propagation',
    code: 'TP-PR',
    name: '伝播',
    summary: '人から人へ',
    description:
      'ある人の感情状態が、別の人の感情状態の起点になる遷移。モデルの S は1人の構成員の内側として書かれている。人をまたぐ遷移をシステムの内に入れるかは、まだ決めていない（OI-5）。',
    relations: [{ ref: 'OI-5', kind: 'issue', note: '人をまたぐ遷移をシステムの内に入れるか（保留）。' }],
  },
  {
    id: 'exit',
    code: 'TP-EX',
    name: '逆流',
    summary: '輪から外れる',
    description:
      '能動の輪から外れていく遷移。どれも既存のリスク（阻害・過剰のとき）・阻害要因 D・因果ループにすでに書かれている。行き先がモデルの節に無いもの（重圧・指示待ち・退屈や挫折・冷笑・しぼむ・消える）は、新しい節を作らず、結果のラベルとして置く。',
  },
];

const s = (...scenes: SceneId[]): TransitionStep => ({ kind: 'scene', scenes });
const who = (holder: TransitionHolder, ...scenes: SceneId[]): TransitionStep => ({ kind: 'scene', scenes, who: holder });
const node = (id: string, label?: string): TransitionStep => (label ? { kind: 'node', node: id, label } : { kind: 'node', node: id });
const outcome = (label: string): TransitionStep => ({ kind: 'label', label });

export const transitions: EmotionTransition[] = [
  /* ---- 移行（点火 → 持続。外発の入口は降ろす） ---- */
  {
    id: 'TP-HO1',
    group: 'handover',
    name: '直せた手応えが、自分で決める感覚になる',
    path: [s('S1'), s('S7'), s('S8')],
    crossPerson: false,
    what: '自分の違和感を直せて「できた」と感じ、次も自分で決めて直したくなる。',
    relations: [
      { ref: 'S1', kind: 'describes', note: 'sceneScope の注記：点火。日常のペインを3行メモで即座に試せるようにして発火させる。' },
      { ref: 'S8', kind: 'describes', note: 'sceneScope の注記：増幅。ガードレール付きの実験枠で、点火のエネルギーを自律へ移す。' },
      { ref: 'S7', kind: 'describes', note: 'sceneScope の注記：持続。低遅延のフィードバックで「できた」を返す。注記の並び（点火 S1 → 増幅 S8 → 持続 S7）は文としてあるが、遷移の要素は無い。TP-HO1 は「できた」（S7）を経て S8 に至る順で置いている。' },
      { ref: 'sim:handover', kind: 'approximates', note: '行動の総量 action が S7・S8 を育てる式。S1 から来た行動かどうかは区別しない。' },
    ],
    status: 'provisional',
  },
  {
    id: 'TP-HO2',
    group: 'handover',
    name: '自分のための改善が、貢献の実感になる',
    path: [s('S1'), s('S9')],
    crossPerson: false,
    what: '自分のために直したことが、周りや顧客の役に立ったと分かる。',
    relations: [
      { ref: 'R3', kind: 'composes', note: 'ループ図の S1 → A と、R3（A → FB → S9 → A）をつなげれば S1 から S9 へ辿れる。遷移としては無い。' },
    ],
    status: 'provisional',
  },
  {
    id: 'TP-HO3',
    group: 'handover',
    name: '是正の一歩が、貢献の実感になる（是正の気持ちも続く）',
    path: [s('S6'), s('S9')],
    keeps: ['S6'],
    crossPerson: false,
    what: '不条理を正す一歩が誰かの助けになったと分かり、構造が変わるまで粘る気持ちが続く。',
    relations: [
      { ref: 'S6', kind: 'scope', note: 'S6 は補助（assist）：義憤は強いが偶発的。エネルギー特性に「構造が変わるまで粘り強く持続する」とある。' },
      { ref: 'T4.2.5', kind: 'requirement', note: '葉 T4.2.5（申告した課題・渡した課題がどうなったかが、申告した本人に返る）：自分の手で直さず持ち主に渡した是正でも、その行方が返れば「誰かの助けになった」と分かる（状態の遷移 TT-12）。' },
    ],
    status: 'provisional',
  },
  {
    id: 'TP-HO4',
    group: 'handover',
    name: '確かめて分かったことが、次の問いを呼ぶ',
    path: [s('S5'), s('S7'), s('S5')],
    crossPerson: false,
    what: '確かめたら分かった・できたと感じ、それが次の問いを呼ぶ。',
    relations: [
      { ref: 'S5', kind: 'scope', note: 'S5 は補助（assist）：意図的には設計しない。裁量があれば自然に生まれる。' },
      { ref: 'T6', kind: 'requirement', note: 'T6（直し方に手が届き、少し難しい）は、働きかける S（T→S の仮説）に S7・S5 を持つ。' },
    ],
    status: 'provisional',
  },
  {
    id: 'TP-HO5',
    group: 'handover',
    name: '危機感で始めても、自分で決めて試す感覚へ移る',
    path: [s('S2'), s('S8', 'S7')],
    release: ['S2'],
    crossPerson: false,
    what: '危機感で始めても、自分で決めて試すうちに、続ける理由が内側（自律・有能感）へ移る。危機感は降ろす。',
    relations: [
      { ref: 'S2', kind: 'scope', note: 'S2 は上限管理（limit）。起きやすくなる条件に「必ず裁量とセットで入れ、これだけに依存しない」とある。' },
      { ref: 'T1', kind: 'scope', note: '上限管理つきのリンク T1→S2（guardedSceneLinks）。危機感は課題が見えること（T1）に伴って現れるが、T1 が積極的に狙う感情ではない。上限の中身（危機の訴求が常態化しない・終わったら降ろす）は T7.3 の葉が持つ。' },
    ],
    status: 'provisional',
  },
  {
    id: 'TP-HO6',
    group: 'handover',
    name: '称賛から、何が良かったか・誰の役に立ったかが分かる',
    path: [s('S3'), s('S7', 'S9')],
    release: ['S3'],
    crossPerson: false,
    what: '称賛をきっかけに、何が良かったか・誰の役に立ったかが分かり、承認が無くても続く。',
    relations: [
      { ref: 'S3', kind: 'scope', note: 'S3 は上限管理（limit）：過度になると評価ハックを生む。回数・ランキングでは与えない。' },
      { ref: 'T4', kind: 'scope', note: '上限管理つきのリンク T4→S3（guardedSceneLinks）。承認は手応え（T4）に伴って現れるが、T4 が積極的に狙う感情ではない。' },
    ],
    status: 'provisional',
  },
  {
    id: 'TP-HO7',
    group: 'handover',
    name: '任されたことを、自分のやり方で形にする',
    path: [s('S4'), s('S8')],
    release: ['S4'],
    crossPerson: false,
    what: '任されたことを、自分のやり方で形にしていく。期待に応えることが、続ける理由ではなくなる。',
    relations: [
      { ref: 'S4', kind: 'scope', note: 'S4 は上限管理（limit）：重圧になると自律性を奪う。期待は伝えても、結果を縛らない。' },
      { ref: 'T5', kind: 'scope', note: '上限管理つきのリンク T5→S4（guardedSceneLinks）。期待への応答は信頼して任せられる関係（T5）の上に成り立つが、T5 が積極的に狙う感情ではない。' },
    ],
    status: 'provisional',
  },

  /* ---- 循環（持続の中の好循環） ---- */
  {
    id: 'TP-CY1',
    group: 'cycle',
    name: '有能感と自律が、互いを広げる',
    path: [s('S7'), s('S8'), s('S7')],
    crossPerson: false,
    what: 'できると、自分で決める範囲が広がり、より大きく試して、またできる。',
    relations: [
      { ref: 'R1', kind: 'composes', note: '有能感ループ（A → FB → S7 → A）。S8 とは能動行動 A を介してしかつながっていない。' },
      { ref: 'R2', kind: 'composes', note: '自律ループ（A → S8 → A）。S7 とは能動行動 A を介してしかつながっていない。' },
      { ref: 'T2.3.4', kind: 'requirement', note: '葉 T2.3.4（実績と習熟に応じて、承認不要の範囲（時間・予算・題材）が広がる）：「できると、自分で決める範囲が広がる」が起きる条件。次の一段難しい課題が見えること（T6.4.2）に依存する。' },
    ],
    status: 'provisional',
  },
  {
    id: 'TP-CY2',
    group: 'cycle',
    name: '意味が分かると、自分で決めて続ける理由になる',
    path: [s('S9'), s('S8')],
    crossPerson: false,
    what: '自分の仕事に意味があると分かると、それが自分で決めて続ける理由になる。',
    relations: [
      { ref: 'S9', kind: 'describes', note: 'S9 の説明：「自分の仕事に意味があるという感覚」「困難な局面で踏ん張る持続の燃料」。S8 への遷移は書かれていない。' },
    ],
    status: 'provisional',
  },
  {
    id: 'TP-CY3',
    group: 'cycle',
    name: '共有が仲間をつくり、落ちたときに補い合う',
    path: [s('S7', 'S8'), s('S10'), s('S7', 'S8')],
    crossPerson: false,
    what: 'できたことや試したことを共有して仲間ができ、誰かのエネルギーが落ちたときに補い合う。',
    relations: [
      { ref: 'R4', kind: 'composes', note: '共創ループ（A → S10 → A）：実験の共有 → 仲間との連帯 → 個人のエネルギー低下を相互補完。S7・S8 とは能動行動 A を介してしかつながっていない。' },
    ],
    status: 'provisional',
  },

  /* ---- 再点火（持続から、次の課題を自分で見つける。輪を閉じる） ---- */
  {
    id: 'TP-RI1',
    group: 'reignition',
    name: '基準が上がり、前は気にならなかったムダが見える',
    path: [s('S7'), s('S1')],
    crossPerson: false,
    what: 'うまくなると自分の基準が上がり、前は気にならなかったムダが違和感として見える。',
    relations: [
      { ref: 'T8', kind: 'requirement', note: 'T8 の要求文：「上がった自分の基準・返ってきた反応・仲間の試行から、次の課題や問いを自分で見つけ」。葉 T8.2.1（上達して上がった自分の基準で、自分の仕事を見直せる）。' },
    ],
    status: 'provisional',
  },
  {
    id: 'TP-RI2',
    group: 'reignition',
    name: '確かめた結果から、もう一段難しい問いが立つ',
    path: [s('S7', 'S5'), s('S5')],
    crossPerson: false,
    what: '確かめた結果から、もう一段難しい次の問いが立つ。',
    relations: [
      { ref: 'T6', kind: 'requirement', note: 'T6 の要求文：「その難易度が習熟に合わせて上がっていく状態が成立していること」。' },
    ],
    status: 'provisional',
  },
  {
    id: 'TP-RI3',
    group: 'reignition',
    name: '顧客を見続けるうちに、次の不満や不条理に気づく',
    path: [s('S9'), s('S6', 'S1')],
    crossPerson: false,
    what: '顧客への貢献を見続けるうちに、次の不満や放置された不条理に気づく。',
    relations: [
      { ref: 'T8', kind: 'requirement', note: 'T8 の要求文：「返ってきた反応…から、次の課題や問いを自分で見つけ」。葉 T8.2.2（顧客・同僚の反応から、次の不満や要望が読み取れる）。' },
      { ref: 'T4.2.5', kind: 'requirement', note: '葉 T4.2.5（申告した課題・渡した課題がどうなったかが、申告した本人に返る）：自分の手の外の不条理を持ち主に渡したとき、その行方が返ることで、次の不満や不条理に気づき続けられる（状態の遷移 TT-12）。' },
    ],
    status: 'provisional',
  },
  {
    id: 'TP-RI4',
    group: 'reignition',
    name: '仲間の違和感や実験が、自分の問いになる',
    path: [s('S10'), s('S1', 'S5')],
    crossPerson: false,
    what: '仲間の違和感や実験に触れて、それが自分の違和感や問いになる。',
    relations: [
      { ref: 'W5', kind: 'describes', note: '業務場面 W5（結果が返る・共有する）の説明：「新しい課題の入口にもなる」。' },
      { ref: 'T8', kind: 'requirement', note: 'T8 の要求文：「仲間の試行から、次の課題や問いを自分で見つけ」。葉 T8.2.3（仲間の違和感・試行・学びが見え、自分の問いにできる）。' },
    ],
    status: 'provisional',
  },

  /* ---- 回復（落ちても輪に戻る） ---- */
  {
    id: 'TP-RC1',
    group: 'recovery',
    name: '失敗が仲間に受け止められ、問いに変わる',
    path: [node('fail'), s('S10'), s('S5')],
    crossPerson: false,
    what: '失敗を仲間が受け止め、失敗が「なぜ？」という問いに変わる。',
    relations: [
      { ref: 'T5', kind: 'requirement', note: 'T5（失敗しても安全で、仲間がいる）：失敗が学習として扱われ、相談・称賛を交わせる仲間がいる。' },
      { ref: 'u5', kind: 'supports', note: 'u5（関係性と対話プロトコル）：指示命令ではなく「問い」で返すマネジメントの型や、同僚間で称賛・相談が循環する構造。' },
      { ref: 'B2', kind: 'opposes', note: '減点萎縮ループ：失敗 → 心理的安全性の低下 → 行動抑制。失敗が逆に働く側。' },
      { ref: 'B3', kind: 'opposes', note: '介入ループ：失敗 → マイクロマネジメント → 自律感の喪失。失敗が逆に働く側。' },
    ],
    status: 'provisional',
  },
  {
    id: 'TP-RC2',
    group: 'recovery',
    name: '無力感から、小さな手応えで「できた」に戻る',
    path: [node('H'), node('FB', '小さな手応え'), s('S7')],
    crossPerson: false,
    what: '動いても無駄だという感覚の中で、小さな手応えが返り、「できた」に戻る。',
    relations: [
      { ref: 'R5', kind: 'composes', note: '自己効力回復ループ（A → FB → H → A）：行動 → 手応え → 無力感の解消 → 行動。「小さな手応え」は、R5 の説明に合わせてフィードバック FB の節に当てた。S7 への遷移は無い。' },
    ],
    status: 'provisional',
  },
  {
    id: 'TP-RC3',
    group: 'recovery',
    name: '疲弊から、余白で休み、小さく再点火する',
    path: [node('fatigue'), outcome('余白で休む'), s('S1', 'S5')],
    crossPerson: false,
    what: '断れて回復の余白があると、休んだあとに小さな違和感や問いから再び点火できる。',
    relations: [
      { ref: 'T7', kind: 'supports', note: 'T7（負荷が持続可能で、断れる）：疲弊を防ぐ側。回復の余白が残っている週の割合を観測指標に持つ。' },
    ],
    status: 'provisional',
  },

  /* ---- 伝播（人から人へ） ---- */
  {
    id: 'TP-PR1',
    group: 'propagation',
    name: '共有された成果が、別の人の問いになる',
    path: [who('Aさん', 'S7', 'S9'), who('Bさん', 'S5', 'S1')],
    crossPerson: true,
    what: 'Aさんが共有した成果を見て、Bさんが「自分の現場でも」「試してみたい」と感じる。',
    relations: [{ ref: 'OI-5', kind: 'issue', note: '人をまたぐ遷移をシステムの内に入れるかは保留。' }],
    status: 'provisional',
  },
  {
    id: 'TP-PR2',
    group: 'propagation',
    name: '個人の実験が共創になり、チームの意味になる',
    path: [who('個々', 'S8'), s('S10'), who('チーム', 'S9')],
    crossPerson: true,
    what: '個々が自分で決めた実験が共創になり、チームとしての意味（貢献）になる。',
    relations: [{ ref: 'OI-5', kind: 'issue', note: '人をまたぐ遷移をシステムの内に入れるかは保留。チームの S9 は、1人の構成員の内側の S とは別のものになる。' }],
    status: 'provisional',
  },

  /* ---- 逆流（輪から外れる） ---- */
  {
    id: 'TP-EX1',
    group: 'exit',
    name: '見えるのに動けず、無力感になる',
    path: [s('S1'), node('H')],
    crossPerson: false,
    what: '違和感は見えるのに動けない状態が続き、無力感に変わる。',
    relations: [
      { ref: 'IF-13', kind: 'risk', note: 'IF-13（L1 × L3）の失敗モード：現場の課題は見えているが、改善するための時間・予算の裁量がなく無力感（学習性無力感）を生む。' },
      { ref: 'D7', kind: 'risk', note: '阻害要因 D7：課題は見えるが動けない（T1 > T2）。見えるのに何もできない状態が続くと、学習性無力感が蓄積する。' },
    ],
    status: 'provisional',
  },
  {
    id: 'TP-EX2',
    group: 'exit',
    name: '危機感が長引き、疲弊から無力感へ',
    path: [s('S2'), node('fatigue'), node('H')],
    crossPerson: false,
    what: '危機感が長期化して疲れ切り、動いても無駄だという無力感になる。',
    relations: [
      { ref: 'S2', kind: 'scope', note: 'S2 は上限管理（limit）。上限管理つきのリンク T1→S2：危機感は課題が見えること（T1）に伴って現れるが、長期化すると疲弊・萎縮に転じるため、T1 が狙う感情ではなく上限を管理する。' },
      { ref: 'T7.3', kind: 'supports', note: '成立条件 T7.3（危機の訴求が常態化しない）：S2 の上限の中身を持つ（危機や期限の訴求が常時の入力にならない・危機が過ぎたら同じ強度で続かない）。防ぐ側。' },
      { ref: 'D9', kind: 'risk', note: '阻害要因 D9：余白を超える負荷を、断れない。危機の常態化は余白を超えて疲弊させる。' },
      { ref: 'fatigue', kind: 'describes', note: 'ループ図に S2 → 疲弊（＋）はある。疲弊 → 無力感の矢印は無い（疲弊は能動行動 A を減らす向きだけ）。S2 → 無力感（＋）の矢印は別にある。' },
    ],
    status: 'provisional',
  },
  {
    id: 'TP-EX3',
    group: 'exit',
    name: '承認を追って、評価ハックになる',
    path: [s('S3'), node('G', '評価ハック')],
    loses: ['S7', 'S9'],
    crossPerson: false,
    what: '承認を得ることが目的になり、数字合わせに向かう。有能感・貢献の意味が消える。',
    relations: [
      { ref: 'D4', kind: 'risk', note: '阻害要因 D4：回数 KPI 化による形骸化。数字合わせのためのフィードバックになり、本来の手応えが意味を失う。' },
      { ref: 'G', kind: 'describes', note: 'ループ図の形骸化 G。「評価ハック」は、形骸化の節に当てた。' },
    ],
    status: 'provisional',
  },
  {
    id: 'TP-EX4',
    group: 'exit',
    name: '期待が重圧になり、自分で決める感覚を失う',
    path: [s('S4'), outcome('重圧')],
    loses: ['S8'],
    crossPerson: false,
    what: '期待に応えなければという感覚が重圧に変わり、自分で決める感覚を失う。',
    relations: [
      { ref: 'S4', kind: 'risk', note: 'S4 の阻害・過剰のとき：重圧になると自律性を奪う。「期待に応えなければ」が義務感に変わると S8 が損なわれる。' },
    ],
    status: 'provisional',
  },
  {
    id: 'TP-EX5',
    group: 'exit',
    name: '介入や正解の提示で、指示待ちになる',
    path: [s('S8'), outcome('指示待ち')],
    crossPerson: false,
    what: '失敗したときに介入されたり、正解を先に渡されたりして、自分で決める感覚が、指示を待つ状態に変わる。',
    relations: [
      { ref: 'B3', kind: 'risk', note: '介入ループ：行動 → 失敗 → マイクロマネジメント → 自律感の喪失 → 行動抑制。' },
      { ref: 'D5', kind: 'risk', note: '阻害要因 D5：失敗時の上長介入・減点評価。' },
      { ref: 'D6', kind: 'risk', note: '阻害要因 D6：上長が「正解」を出し続ける。S8 が育たず指示待ちに収束する。' },
    ],
    status: 'provisional',
  },
  {
    id: 'TP-EX6',
    group: 'exit',
    name: '難易度が合わず、退屈や挫折になる',
    path: [s('S7'), outcome('退屈・挫折')],
    crossPerson: false,
    what: '難易度が易しすぎる・難しすぎる、または上がらないため、手応えが退屈や挫折に変わる。',
    relations: [
      { ref: 'T6', kind: 'supports', note: 'T6（直し方に手が届き、少し難しい）：手応えは易しすぎても難しすぎても生まれず、難易度が上がらないと消える。防ぐ側。' },
      { ref: 'D8', kind: 'risk', note: '阻害要因 D8：直し方が届かず、正解だけが渡される。難易度も習熟に合わせて上がらない。' },
    ],
    status: 'provisional',
  },
  {
    id: 'TP-EX7',
    group: 'exit',
    name: '使命感で際限なく続け、燃え尽きる',
    path: [s('S9', 'S6'), node('fatigue', '燃え尽き')],
    crossPerson: false,
    what: '貢献や是正への使命感で際限なく続け、燃え尽きる。',
    relations: [
      { ref: 'T7', kind: 'supports', note: 'T7（負荷が持続可能で、断れる）：是正（S6）・貢献（S9）は、断れず余白を超えると疲弊に転じる。防ぐ側。' },
      { ref: 'D9', kind: 'risk', note: '阻害要因 D9：使命を理由にした際限ない要請は、余白を超えて疲弊させる。' },
    ],
    status: 'provisional',
  },
  {
    id: 'TP-EX8',
    group: 'exit',
    name: '正す手段が無く、冷笑になる',
    path: [s('S6'), outcome('冷笑')],
    crossPerson: false,
    what: '不条理は見えるのに正す手段が無く、義憤が冷笑に変わる。',
    relations: [
      { ref: 'S6', kind: 'risk', note: 'S6 の阻害・過剰のとき：見えるだけで是正の手段がないと、無力感や冷笑に変わる。' },
      { ref: 'T4.2.5', kind: 'supports', note: '葉 T4.2.5（申告した課題・渡した課題がどうなったかが、申告した本人に返る）：申告・引き渡しのあと行方が返らないと「言っても変わらない」と感じる（失敗モード V19）。防ぐ側。' },
    ],
    status: 'provisional',
  },
  {
    id: 'TP-EX9',
    group: 'exit',
    name: '試すことが義務になり、好奇心がしぼむ',
    path: [s('S5'), outcome('しぼむ')],
    crossPerson: false,
    what: '試すことが義務になり、確かめたい気持ちがしぼむ。',
    relations: [{ ref: 'S5', kind: 'risk', note: 'S5 の阻害・過剰のとき：ノルマ化されると「試す理由」が義務に変わって萎む。' }],
    status: 'provisional',
  },
  {
    id: 'TP-EX10',
    group: 'exit',
    name: '直したら終わり、次の違和感が来ない',
    path: [s('S1'), outcome('消える')],
    crossPerson: false,
    what: '直したら違和感は消え、次の違和感が来ない。',
    relations: [
      { ref: 'B1', kind: 'risk', note: '違和感消費ループ：行動で違和感が解消されると点火源が減る。点火系だけでは必ず減衰する。' },
      { ref: 'T8', kind: 'supports', note: 'T8（試した結果から、次の課題が見つかる）：直したあとに振り返り、次の課題を自分で見つけてすぐ次の試行へつなげる。防ぐ側。葉 T8.4.2（見つけた課題が記録され、消えない）。' },
    ],
    status: 'provisional',
  },
];
