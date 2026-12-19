import { decompNodes as defaultDecompNodes, type DecompNode } from '../model/decomposition';
import type {
  HypothesisStep,
  StateTransition,
  StateTransitionBackflow,
  StateTransitionId,
  StateTransitionVariant,
  TransitionHypothesis,
  TransitionStage,
} from '../model/stateTransitions';
import type { TransitionId } from '../model/transitions';
import type { StateId } from '../model/types';

/**
 * 状態の遷移（src/model/stateTransitions.ts）を読むための関数。
 * モデルのファイルにはデータだけを置き、読み方（段のつながりの区別・逆引き）はここに置く。
 */

/* ------------------------------------------------------------------ */
/* 段の並び                                                              */
/* ------------------------------------------------------------------ */

const stateOf = (leaf: string) => leaf.split('.')[0] as StateId;

/** 変種のキーから変種を引く */
export function variantOf(tt: StateTransition, key: string | undefined): StateTransitionVariant | undefined {
  return key ? tt.variants?.find((v) => v.key === key) : undefined;
}

/** 変種を当てた段の並び。変種が無ければ、段の並びそのもの */
export function effectiveStages(tt: StateTransition, variantKey?: string): TransitionStage[] {
  const v = variantOf(tt, variantKey);
  if (!v) return tt.stages;
  if (!v.replaces) return v.stages;
  const [a, b] = v.replaces;
  return [...tt.stages.slice(0, a), ...v.stages, ...tt.stages.slice(b)];
}

/** 変種の段が、変種を当てた並びの何番目から何番目か（置き換えた段を目立たせるため） */
export function variantSpan(v: StateTransitionVariant): [number, number] {
  return v.replaces ? [v.replaces[0], v.replaces[0] + v.stages.length] : [0, v.stages.length];
}

export interface StageSequence {
  /** 変種（無ければ段の並びそのもの） */
  variant?: StateTransitionVariant;
  stages: TransitionStage[];
}

/** 段の並びと、変種ごとの並び（段の並びが空なら、変種の並びだけ） */
export function stageSequences(tt: StateTransition): StageSequence[] {
  return [...(tt.stages.length ? [{ stages: tt.stages }] : []), ...(tt.variants ?? []).map((v) => ({ variant: v, stages: effectiveStages(tt, v.key) }))];
}

/** 状態の遷移の段に出てくる葉（変種を含む） */
export function leavesOf(tt: StateTransition): string[] {
  return [...new Set(stageSequences(tt).flatMap((s) => s.stages.flatMap((x) => x.leaves)))];
}

/** 段に出てくる T の並び（同じ段に複数あれば「・」でつなぐ。続けて同じものは1つにまとめる）。例：T4 → T6 → T2 → T6・T3 */
export function statePath(stages: TransitionStage[]): string[] {
  const out: string[] = [];
  for (const s of stages) {
    const label = [...new Set(s.leaves.map(stateOf))].join('・');
    if (out[out.length - 1] !== label) out.push(label);
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* 段と段のつながり                                                        */
/* ------------------------------------------------------------------ */

/**
 * 前の段から次の段へのつながりの区別。
 * dependsOn: 次の段の葉が、前の段の葉に依存する（葉の dependsOn と重なる）
 * action   : 次の段の前に、本人の行動を挟む（環境の葉ではなく、本人の行動が橋渡しする）
 * order    : 葉の依存にも本人の行動にも無い、この状態の遷移で置いた新しい順序
 */
export type StageLinkKind = 'dependsOn' | 'action' | 'order';

export const stageLinkLabel: Record<StageLinkKind, string> = {
  dependsOn: '葉の依存と重なる',
  action: '本人の行動を挟む',
  order: '新しい順序',
};

export interface StageLink {
  kind: StageLinkKind;
  /** 次の段の葉 → 前の段の葉（dependsOn） */
  deps: [string, string][];
  /** 本人の行動（action のとき） */
  action?: string;
}

/** 前の段 prev から次の段 next へのつながり */
export function stageLink(prev: TransitionStage, next: TransitionStage, nodes: DecompNode[] = defaultDecompNodes): StageLink {
  const deps: [string, string][] = next.leaves.flatMap((l) => (nodes.find((n) => n.id === l)?.dependsOn ?? []).filter((d) => prev.leaves.includes(d)).map((d) => [l, d] as [string, string]));
  if (deps.length) return { kind: 'dependsOn', deps, ...(next.action ? { action: next.action } : {}) };
  if (next.action) return { kind: 'action', deps, action: next.action };
  return { kind: 'order', deps };
}

/** 段の並びのつながり（段の数 − 1 個） */
export function stageLinks(stages: TransitionStage[], nodes: DecompNode[] = defaultDecompNodes): StageLink[] {
  return stages.slice(1).map((s, i) => stageLink(stages[i], s, nodes));
}

/** 葉の依存先のうち、この状態の遷移の段に出てこないもの（外の前提） */
export function outsidePrereqs(tt: StateTransition, leaf: string, nodes: DecompNode[] = defaultDecompNodes): string[] {
  const inside = new Set(leavesOf(tt));
  return (nodes.find((n) => n.id === leaf)?.dependsOn ?? []).filter((d) => !inside.has(d));
}

/* ------------------------------------------------------------------ */
/* 逆引き                                                                */
/* ------------------------------------------------------------------ */

/** id が葉・成立条件・T のどれでも、その下にある葉（または同じもの）か */
const under = (leaf: string, id: string) => leaf === id || leaf.startsWith(`${id}.`);

/** 葉・成立条件・T を選んだとき、それを段に含む状態の遷移 */
export function stateTransitionsContaining(sts: StateTransition[], id: string): StateTransition[] {
  return sts.filter((tt) => leavesOf(tt).some((l) => under(l, id)));
}

/** 葉・成立条件・T を選んだとき、それが崩れると起きる逆流（崩れる葉が T 全体のときも含む） */
export function backflowsBreaking(sts: StateTransition[], id: string): { tt: StateTransition; backflow: StateTransitionBackflow }[] {
  return sts.flatMap((tt) => tt.backflows.filter((b) => b.breaks.some((x) => under(x, id) || under(id, x))).map((backflow) => ({ tt, backflow })));
}

/** 逆流 TP-EX を選んだとき、それを起こしうる状態の遷移（崩れる側） */
export function backflowsOfExit(sts: StateTransition[], exit: TransitionId): { tt: StateTransition; backflow: StateTransitionBackflow }[] {
  return sts.flatMap((tt) => tt.backflows.filter((b) => b.exit === exit).map((backflow) => ({ tt, backflow })));
}

/** 感情の遷移の仮説（a・b・c の順） */
export function hypothesesOf(hs: TransitionHypothesis[], tp: TransitionId): TransitionHypothesis[] {
  return hs.filter((h) => h.transition === tp);
}

/** 状態の遷移を並びに含む仮説 */
export function hypothesesUsing(hs: TransitionHypothesis[], tt: StateTransitionId): TransitionHypothesis[] {
  return hs.filter((h) => h.steps.some((s) => s.tt === tt));
}

/** 状態の遷移が支える感情の遷移（重ねない） */
export function supportedTransitions(hs: TransitionHypothesis[], tt: StateTransitionId): TransitionId[] {
  return [...new Set(hypothesesUsing(hs, tt).map((h) => h.transition))];
}

/* ------------------------------------------------------------------ */
/* 文字にする                                                              */
/* ------------------------------------------------------------------ */

/** 仮説の名前（例：a「受益者の反応が届く」）。ラベルが無ければ空 */
export function hypothesisLabel(h: TransitionHypothesis): string {
  return h.label ? `${h.label}「${h.name ?? ''}」` : '';
}

/** 仮説の一歩を文字にする（例：TT-10（危機）／TT-7（Bさん・T8.2.3）） */
export function hypothesisStepText(step: HypothesisStep, sts: StateTransition[]): string {
  const tt = sts.find((x) => x.id === step.tt);
  const extra = [step.who, variantOf(tt!, step.variant)?.name ?? step.variant, step.pick].filter(Boolean);
  return `${step.tt}${extra.length ? `（${extra.join('・')}）` : ''}`;
}

/** 仮説の並びを文字にする（例：TT-1 → TT-3 → TT-4（定例で）） */
export function hypothesisText(h: TransitionHypothesis, sts: StateTransition[]): string {
  return h.steps.map((s) => hypothesisStepText(s, sts)).join(' → ');
}

/** 段を文字にする（例：[T1.1.1, T1.4.4]／（本人が試す）[T4.1.3]／[T8.2.1 / T8.2.2 のいずれか]） */
export function stageText(s: TransitionStage): string {
  const body = s.mode === 'any' ? `[${s.leaves.join(' / ')} のいずれか]` : `[${s.leaves.join(', ')}]`;
  return `${s.action ? `（${s.action}）` : ''}${body}`;
}

/** 段の並びを文字にする */
export function stagesText(stages: TransitionStage[]): string {
  return stages.map(stageText).join(' → ');
}

const linkShort: Record<StageLinkKind, string> = { dependsOn: '依存', action: '行動', order: '順序' };

/** 段の並びを、段と段のつながりの区別を添えて文字にする（例：[T4.4.3] →(依存) [T6.4.1, T6.2.3] →(順序) [T6.4.2]） */
export function stagesLinkedText(stages: TransitionStage[], nodes: DecompNode[] = defaultDecompNodes): string {
  return stages.map((s, i) => (i === 0 ? stageText(s) : ` →(${linkShort[stageLink(stages[i - 1], s, nodes).kind]}) ${stageText(s)}`)).join('');
}
