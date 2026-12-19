import type { StateId } from './types';
import type { TransitionHolder, TransitionId } from './transitions';

/**
 * 状態の遷移（仮説）。
 *
 * 感情状態 S は人の内側の状態で、外から操作しない。設計するのは環境の側の状態 T（scope.ts の targetStates、decomposition.ts の成立条件と葉）である。
 * ここに置くのは、感情の遷移（transitions.ts の TP）ごとに「どの状態 T の遷移が、それを成り立たせるか」の仮説。
 *
 * 状態の遷移の基本形は「出発の S を支える T → 通り道の T（S を直接起こさない T2・T7・T8）→ 行き先の S を支える T」。
 * 種類は 成立・解除・回復 の3つ。T5・T7 は一度成り立てばよいのではなく、成り立ち続けるべき状態で、崩れると逆流（TP-EX）が起きる。
 *
 * 1つの感情の遷移に複数の仮説（a・b・c）があってよく、1つの状態の遷移が複数の感情の遷移を支えてよい。
 * この多対多と順番は、transitionHypotheses（TP ごとの TT の並び）で表す。逆流 TP-EX は仮説の一覧に入れず、各 TT の backflows から引く。
 *
 * すべて暫定の仮説。T の定義・葉の依存（dependsOn）・ループ・シミュレーションには反映していない。
 * 段の並びは、葉の依存（dependsOn）に沿う：依存先は、前の段か同じ段にある（同じ段＝同時に成り立つ）。
 * 段と段のつながりが葉の依存（dependsOn）と重なるか・本人の行動を挟むか・新しい順序かは、データに書かず
 * src/analysis/stateTransitions.ts で葉の dependsOn から求める（依存を書き換えたときに食い違わないように）。
 */

/* ------------------------------------------------------------------ */
/* 型                                                                    */
/* ------------------------------------------------------------------ */

/** 種類：成立・解除・回復 */
export type StateTransitionKind = 'establish' | 'release' | 'recover';

/** 状態の遷移の ID。感情の遷移（TP-）・既存の ID と混ざらないよう TT- で始める */
export type StateTransitionId = `TT-${number}`;

export interface StateTransitionKindInfo {
  id: StateTransitionKind;
  name: string;
  /** 一行の要約 */
  summary: string;
  description: string;
}

/**
 * 段：同時に成り立つ葉の集まり。段の並びは、前の段が成り立ってから次の段が成り立つ順。
 * 葉が依存している葉（dependsOn）が同じ状態の遷移にあるなら、それは前の段か同じ段にある（同じ段＝同時に成り立つ）。
 */
export interface TransitionStage {
  /** この段で成り立つ葉（decomposition.ts の第3階層の ID） */
  leaves: string[];
  /** 'any'：葉のいずれか1つが成り立てばよい（例：TT-7 の手がかりの源）。無ければ、すべてが同時に成り立つ */
  mode?: 'any';
  /** この段の前に挟む、本人の行動・出来事（例：本人が試す・失敗する）。この段へは、環境の葉ではなく本人の行動が橋渡しする */
  action?: string;
  /** この段についての補足 */
  note?: string;
}

/**
 * 変種：同じ状態の遷移の、別の段の並び（小さく始めるとき・定例のとき・危機／称賛／期待など）。
 */
export interface StateTransitionVariant {
  /** 仮説の並び（transitionHypotheses）から指すキー */
  key: string;
  name: string;
  /**
   * 置き換える段の範囲 [始め, 終わり)（段の番号は 0 始まり、終わりは含まない）。
   * 無ければ、段の並び全体をこの変種の段で置き換える。
   */
  replaces?: [number, number];
  stages: TransitionStage[];
  note?: string;
}

/** 崩れると起きる逆流 */
export interface StateTransitionBackflow {
  /** 逆流（感情の遷移 TP-EX） */
  exit: TransitionId;
  /** 崩れる葉（葉に絞れないときは T） */
  breaks: string[];
  /** 変種に結びつく逆流なら、その変種のキー */
  variant?: string;
  note?: string;
}

export interface StateTransition {
  id: StateTransitionId;
  kind: StateTransitionKind;
  name: string;
  /** 環境の側で起きていること（1〜2文） */
  what: string;
  /** 段の並び。変種だけを持つ状態の遷移（TT-10）では空 */
  stages: TransitionStage[];
  variants?: StateTransitionVariant[];
  note?: string;
  /** 崩れると起きる逆流 */
  backflows: StateTransitionBackflow[];
  /** 仮説（暫定）。T の定義・葉の依存・ループ・シミュレーションには反映していない */
  status: 'provisional';
}

/** 仮説の並びの一歩：どの状態の遷移を、どの変種で通るか */
export interface HypothesisStep {
  tt: StateTransitionId;
  /** 変種のキー（StateTransitionVariant.key） */
  variant?: string;
  /** いずれか1つの段（mode 'any'）から選ぶ葉（例：TT-7 の手がかりの源 T8.2.1） */
  pick?: string;
  /** 人をまたぐとき、誰の側で起きるか（伝播） */
  who?: TransitionHolder;
}

/** 感情の遷移ごとの仮説：どの状態の遷移が、どの順で、その感情の遷移を成り立たせるか */
export interface TransitionHypothesis {
  transition: TransitionId;
  /** 仮説のラベル（a・b・c）。1つだけなら空 */
  label: '' | 'a' | 'b' | 'c';
  /** 仮説の名前（ラベルがあるとき） */
  name?: string;
  steps: HypothesisStep[];
  note?: string;
}

/** 一度成り立てばよいのではなく、成り立ち続けるべき状態 */
export interface SustainedState {
  state: StateId;
  note: string;
}

/* ------------------------------------------------------------------ */
/* 値                                                                    */
/* ------------------------------------------------------------------ */

export const STATE_TRANSITION_STATUS_NOTE =
  '仮説（暫定）。どの状態 T の遷移が感情の遷移を成り立たせるかの見立てで、T の定義・葉の依存（dependsOn）・ループ・シミュレーションには反映していない。';

export const stateTransitionKinds: StateTransitionKindInfo[] = [
  {
    id: 'establish',
    name: '成立',
    summary: '葉が順に成り立ち、次の S を支える T に移る',
    description:
      'ある T の葉が成り立ち、続いて次の T の葉が成り立つ。基本形は「出発の S を支える T → 通り道の T（S を直接起こさない T2・T7・T8）→ 行き先の S を支える T」。同じ T の中で葉が移るもの（TT-4）もある。',
  },
  {
    id: 'release',
    name: '解除',
    summary: '外から来た動機を降ろす',
    description:
      '入口になった危機感 S2・承認 S3・期待 S4 を、入口のあと、疲弊・重圧の前に降ろす。降ろすのは S そのものではなく、それを強める環境の側の訴求で、代わりに自分の発案・自分のやり方として区別される葉が成り立つ。',
  },
  {
    id: 'recover',
    name: '回復',
    summary: '崩れた状態から戻る',
    description: '負荷が余白を超えて崩れた状態から、負荷を下ろし、休み、続きから再開できる状態へ戻る。成り立ち続けるべき T7 が崩れたときの戻り道。',
  },
];

export const sustainedStates: SustainedState[] = [
  { state: 'T5', note: '失敗しても安全で、仲間がいる状態は、試すたびに成り立ち続ける必要がある。崩れる葉と、そのとき起きる逆流は、各 TT の逆流に置く。' },
  { state: 'T7', note: '負荷が持続可能で、断れる状態は、続けるあいだ成り立ち続ける必要がある。崩れる葉と、そのとき起きる逆流は、各 TT の逆流に置く。' },
];

const st = (...leaves: string[]): TransitionStage => ({ leaves });
const act = (action: string, ...leaves: string[]): TransitionStage => ({ leaves, action });
const any = (note: string, ...leaves: string[]): TransitionStage => ({ leaves, mode: 'any', note });

export const stateTransitions: StateTransition[] = [
  {
    id: 'TT-1',
    kind: 'establish',
    name: '見える → 動ける',
    what: '現場の違和感が申告として記録され、気づいた場面から次の一歩が近い状態から、その場で・最小の入力で・承認不要の範囲を信じて始められる状態へ移る。',
    stages: [st('T1.1.1'), st('T1.4.4', 'T2.1.1', 'T2.2.1', 'T2.3.3')],
    note: 'T1 と T2 は同時に成り立つ必要がある（T2 の why）。T1.4.4（次の一歩が近い）と T2.1.1（その場で始められる）は同時に成り立つので、同じ段に置く。',
    backflows: [{ exit: 'TP-EX1', breaks: ['T2.1.1', 'T2.3.3', 'T2.4.3'] }],
    status: 'provisional',
  },
  {
    id: 'TT-2',
    kind: 'establish',
    name: '動ける → 直し方に手が届く',
    what: 'その場で始められる状態から、最初に確かめる手順が分かり、力量に合った課題を自分で選べる状態へ移る。',
    stages: [st('T2.1.1'), st('T6.1.1', 'T6.2.1')],
    variants: [
      {
        key: 'small-start',
        name: '小さく始める',
        replaces: [1, 2],
        stages: [st('T6.2.2', 'T2.2.2')],
        note: '難しすぎる課題を小さく分け、準備・報告の手続きなしに一歩目に入る。',
      },
    ],
    backflows: [],
    status: 'provisional',
  },
  {
    id: 'TT-3',
    kind: 'establish',
    name: '試した結果が本人に返る',
    what: '本人が試したあと、内容と結果が対応づけて記録され、本人に直接・速く届き、自分の行動との因果と進歩として分かる状態へ移る。',
    stages: [act('本人が試す', 'T4.1.3'), st('T4.2.1'), st('T4.3.1'), st('T4.4.1', 'T4.4.3')],
    variants: [
      {
        key: 'small-return',
        name: '小さく返す',
        replaces: [2, 3],
        stages: [st('T4.3.2')],
        note: '結果が確定する前に、途中経過が返る。',
      },
    ],
    backflows: [],
    status: 'provisional',
  },
  {
    id: 'TT-4',
    kind: 'establish',
    name: '結果が貢献として意味づけされる',
    what: '顧客・周囲の反応が記録されて本人に届き、結果が顧客・組織への貢献として意味づけされ、承認・感謝が具体的に返る状態へ移る。',
    stages: [st('T4.1.2'), st('T4.2.4'), st('T4.4.2', 'T4.4.4')],
    variants: [
      {
        key: 'regular',
        name: '定例で',
        stages: [st('T4.3.3'), st('T4.4.2')],
        note: '定期の場で結果が必ず取り上げられ、そこで貢献として意味づけされる。',
      },
    ],
    note: 'T4 の中で葉が移る。',
    backflows: [],
    status: 'provisional',
  },
  {
    id: 'TT-5',
    kind: 'establish',
    name: '自分の発案として残り、次を委ねられる',
    what: '試した内容と結果が自分の発案として記録された状態から、結果の扱いと次の一手が本人に委ねられ、上長は問いで返し、試す題材を自分で選べる状態へ移る。',
    stages: [st('T3.5.1'), st('T3.5.2', 'T3.4.1', 'T3.1.1')],
    backflows: [
      { exit: 'TP-EX5', breaks: ['T2.5.1', 'T3.4.1', 'T5.3.1', 'T6.3.3'] },
      { exit: 'TP-EX9', breaks: ['T3.3.1', 'T8.3.2'] },
    ],
    status: 'provisional',
  },
  {
    id: 'TT-6',
    kind: 'establish',
    name: '習熟に応じて、範囲と難易度が上がる',
    what: '以前より良くなったことが見える状態から、できるようになったことと自分の力量が分かり、次の一段難しい課題が見え、承認不要の範囲が広がり、その難易度の課題を自分で選べる状態へ移る。',
    stages: [st('T4.4.3'), st('T6.4.1', 'T6.2.3'), st('T6.4.2'), st('T2.3.4'), st('T6.2.1', 'T3.1.1')],
    note: 'T2.3.4 は T6.4.2 に依存しているので、この順にする。',
    backflows: [{ exit: 'TP-EX6', breaks: ['T6.2.1', 'T6.4.3'] }],
    status: 'provisional',
  },
  {
    id: 'TT-7',
    kind: 'establish',
    name: '振り返りで、次の課題が見つかる',
    what: '試行の区切りに振り返る場と余白がある状態から、試行の中の手がかりをもとに、上長が先に決めずに次の課題を自分で見つけ、その場で宣言・記録され、現場からの申告として再び見える状態へ移る。',
    stages: [
      st('T8.1.1', 'T8.1.2'),
      any('手がかりの源（いずれか）。それぞれの前提（T8.2.1←T4.4.3、T8.2.2←T4.2.4・T1.1.2、T8.2.3←T5.2.2、T8.2.4←T5.2.3）は、どれも既存の dependsOn。', 'T8.2.1', 'T8.2.2', 'T8.2.3', 'T8.2.4'),
      st('T8.3.1'),
      st('T8.4.1', 'T8.4.2', 'T1.1.1'),
    ],
    note: '見つけた課題が記録されること（T8.4.2）が、そのまま次の T1 の入口（T1.1.1 現場からの申告として記録される）になる。',
    backflows: [{ exit: 'TP-EX10', breaks: ['T8'] }],
    status: 'provisional',
  },
  {
    id: 'TT-8',
    kind: 'establish',
    name: '試行と学びが共有され、仲間が反応する',
    what: '試した内容・結果と失敗の学びが記録された状態から、記録が共有されて他の人も参照でき、同僚どうしの称賛と相談が返る状態へ移る。',
    stages: [st('T4.1.3', 'T5.2.1'), st('T5.2.2'), st('T5.5.2', 'T5.4.1')],
    backflows: [],
    status: 'provisional',
  },
  {
    id: 'TT-9',
    kind: 'establish',
    name: '失敗が受け止められ、学びになる',
    what: '失敗したとき、減点されず、上長が介入せず、周囲が責めずに事実と学びを聞く状態から、相談でき、失敗の学びが記録され、次の試行に活かされる状態へ移る。',
    stages: [act('失敗する', 'T5.1.1', 'T5.3.1', 'T5.3.2'), st('T5.4.1'), st('T5.2.1'), st('T5.2.3')],
    backflows: [{ exit: 'TP-EX4', breaks: ['T5.1.3', 'T3.5.3'] }],
    status: 'provisional',
  },
  {
    id: 'TT-10',
    kind: 'release',
    name: '外から来た動機を降ろす',
    what: '入口になった危機・称賛・期待の訴求が、入口のあとに強度を下げ、自分の発案・自分のやり方として区別される状態へ移る。',
    stages: [],
    variants: [
      {
        key: 'crisis',
        name: '危機',
        stages: [st('T7.3.2'), st('T3.3.3')],
        note: '危機感 S2 は、課題が見えること（T1）に伴って現れる（上限管理つきのリンク T1→S2）。',
      },
      {
        key: 'praise',
        name: '称賛',
        stages: [st('T4.4.4', 'T5.5.3'), st('T4.5.1', 'T3.3.2')],
        note: '承認 S3 は、手応え（T4）に伴って現れる（上限管理つきのリンク T4→S3）。',
      },
      {
        key: 'expectation',
        name: '期待',
        stages: [st('T5.1.2'), st('T3.2.1', 'T3.5.3')],
        note: '期待への応答 S4 は、信頼して任せられる関係（T5）に伴って現れる（上限管理つきのリンク T5→S4）。',
      },
    ],
    note: '入口のあと、疲弊・重圧の前に降ろす。',
    backflows: [
      { exit: 'TP-EX2', breaks: ['T7.3.1', 'T7.3.2'], variant: 'crisis' },
      { exit: 'TP-EX3', breaks: ['T4.5.1', 'T4.5.3', 'T3.3.2'], variant: 'praise' },
      { exit: 'TP-EX4', breaks: ['T5.1.3', 'T3.5.3'], variant: 'expectation' },
    ],
    status: 'provisional',
  },
  {
    id: 'TT-11',
    kind: 'recover',
    name: '負荷を下ろし、休み、続きから再開する',
    what: '疲弊の兆候が見える状態から、余白を超える依頼を断れ、負荷を分けられ、回復の余白を経て、途中から再開でき、通知疲れで課題が見えなくならない状態へ戻る。',
    stages: [st('T7.4.3'), st('T7.2.1', 'T7.4.2'), st('T7.4.1'), st('T6.3.2', 'T1.5.2')],
    backflows: [
      { exit: 'TP-EX2', breaks: ['T7.4.1'] },
      { exit: 'TP-EX7', breaks: ['T7.1.3', 'T7.2.3'] },
    ],
    status: 'provisional',
  },
  {
    id: 'TT-12',
    kind: 'establish',
    name: '渡した課題の行方が、本人に返る',
    what: '課題の持ち主が決まっていて、自分の手の外の課題を渡せる状態から、申告した課題・渡した課題がどうなったかが本人に返る状態へ移る。',
    stages: [st('T1.4.2', 'T8.4.3'), st('T4.2.5')],
    backflows: [{ exit: 'TP-EX8', breaks: ['T1.4.2', 'T2.5.2', 'T4.2.5'] }],
    status: 'provisional',
  },
];

const tt = (id: StateTransitionId, o: Omit<HypothesisStep, 'tt'> = {}): HypothesisStep => ({ tt: id, ...o });
const one = (transition: TransitionId, steps: HypothesisStep[], note?: string): TransitionHypothesis =>
  note ? { transition, label: '', steps, note } : { transition, label: '', steps };
const alt = (transition: TransitionId, label: 'a' | 'b' | 'c', name: string, steps: HypothesisStep[]): TransitionHypothesis => ({ transition, label, name, steps });

/** 感情の遷移ごとの仮説（移行・循環・再点火・回復・伝播）。逆流 TP-EX は入れず、各 TT の backflows から引く */
export const transitionHypotheses: TransitionHypothesis[] = [
  /* ---- 移行 ---- */
  one('TP-HO1', [tt('TT-1'), tt('TT-2'), tt('TT-3'), tt('TT-5')]),
  alt('TP-HO2', 'a', '受益者の反応が届く', [tt('TT-1'), tt('TT-3'), tt('TT-4')]),
  alt('TP-HO2', 'b', '共有した改善が使われる', [tt('TT-1'), tt('TT-3'), tt('TT-8'), tt('TT-4')]),
  alt('TP-HO2', 'c', '定例で意味づけ', [tt('TT-1'), tt('TT-3'), tt('TT-4', { variant: 'regular' })]),
  alt('TP-HO3', 'a', '渡して直してもらう', [tt('TT-1'), tt('TT-12'), tt('TT-4')]),
  alt('TP-HO3', 'b', '自分の手で直す', [tt('TT-1'), tt('TT-2'), tt('TT-3'), tt('TT-4')]),
  alt('TP-HO4', 'a', '難易度の段へ', [tt('TT-2'), tt('TT-3'), tt('TT-6')]),
  alt('TP-HO4', 'b', '振り返りから', [tt('TT-2'), tt('TT-3'), tt('TT-7', { pick: 'T8.2.4' })]),
  one('TP-HO5', [tt('TT-1'), tt('TT-3'), tt('TT-10', { variant: 'crisis' }), tt('TT-5')]),
  one('TP-HO6', [tt('TT-10', { variant: 'praise' }), tt('TT-3'), tt('TT-4')]),
  one('TP-HO7', [tt('TT-10', { variant: 'expectation' }), tt('TT-9'), tt('TT-5')]),

  /* ---- 循環 ---- */
  one('TP-CY1', [tt('TT-6'), tt('TT-5')]),
  one('TP-CY2', [tt('TT-4'), tt('TT-5')]),
  one('TP-CY3', [tt('TT-8'), tt('TT-9')]),

  /* ---- 再点火 ---- */
  one('TP-RI1', [tt('TT-3'), tt('TT-7', { pick: 'T8.2.1' })]),
  one('TP-RI2', [tt('TT-6'), tt('TT-7', { pick: 'T8.2.4' })]),
  alt('TP-RI3', 'a', '反応から読む', [tt('TT-4'), tt('TT-7', { pick: 'T8.2.2' })]),
  alt('TP-RI3', 'b', '手の外は渡す', [tt('TT-4'), tt('TT-7'), tt('TT-12')]),
  one('TP-RI4', [tt('TT-8'), tt('TT-7', { pick: 'T8.2.3' })]),

  /* ---- 回復 ---- */
  one('TP-RC1', [tt('TT-9'), tt('TT-7', { pick: 'T8.2.4' })]),
  one('TP-RC2', [tt('TT-2', { variant: 'small-start' }), tt('TT-3', { variant: 'small-return' })]),
  one('TP-RC3', [tt('TT-11'), tt('TT-1')]),

  /* ---- 伝播 ---- */
  one('TP-PR1', [tt('TT-8', { who: 'Aさん' }), tt('TT-7', { who: 'Bさん', pick: 'T8.2.3' })], 'T8.2.3 は「仲間」の試行。仲間の外まで広げるかは OI-5。'),
  one('TP-PR2', [tt('TT-8'), tt('TT-4')], 'チームとしての意味づけをする T は無い（OI-5）。'),
];
