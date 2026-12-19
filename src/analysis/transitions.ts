import { loopNodes as defaultLoopNodes } from '../model/loops';
import type { EmotionTransition, TransitionGroup, TransitionStep } from '../model/transitions';
import type { LoopNode } from '../model/types';

/**
 * 感情の遷移（src/model/transitions.ts）を読むための関数。
 * モデルのファイルにはデータだけを置き（外部の取り込みツールが値として書き出すため）、読み方はここに置く。
 */

/** 道筋の一歩が指す、モデルの要素の ID（S か、ループ図の節）。結果のラベルは要素を持たない */
export function stepIds(step: TransitionStep): string[] {
  if (step.kind === 'scene') return step.scenes;
  if (step.kind === 'node') return [step.node];
  return [];
}

/** 道筋の一歩を文字にする（例：S7・S8／Aさんの S7・S9／評価ハック（G）／重圧） */
export function stepText(step: TransitionStep, nodes: LoopNode[] = defaultLoopNodes): string {
  if (step.kind === 'scene') return `${step.who ? `${step.who}の ` : ''}${step.scenes.join('・')}`;
  if (step.kind === 'node') return `${step.label ?? nodes.find((n) => n.id === step.node)?.label ?? step.node}（${step.node}）`;
  return step.label;
}

/** 道筋を文字にする（例：S1 → S7 → S8） */
export function pathText(t: EmotionTransition, nodes: LoopNode[] = defaultLoopNodes): string {
  return t.path.map((x) => stepText(x, nodes)).join(' → ');
}

/** 道筋に、降ろす・続く・失う S を添えた文字（例：S2 → S8・S7（S2 は降ろす）） */
export function flowText(t: EmotionTransition, nodes: LoopNode[] = defaultLoopNodes): string {
  const notes = [
    ...(t.release?.length ? [`${t.release.join('・')} は降ろす`] : []),
    ...(t.keeps?.length ? [`${t.keeps.join('・')} も続く`] : []),
    ...(t.loses?.length ? [`${t.loses.join('・')} を失う`] : []),
  ];
  return `${pathText(t, nodes)}${notes.length ? `（${notes.join('／')}）` : ''}`;
}

/** 道筋にある結果のラベル（モデルに節が無い経由点・行き先） */
export function outcomeLabels(t: EmotionTransition): string[] {
  return t.path.flatMap((x) => (x.kind === 'label' ? [x.label] : []));
}

/** 群の ID から群を引く */
export function groupOf(groups: TransitionGroup[], t: EmotionTransition): TransitionGroup {
  return groups.find((g) => g.id === t.group)!;
}

export interface TransitionsThrough {
  /** この要素から出ていく（道筋の最後以外の歩にある） */
  outgoing: EmotionTransition[];
  /** この要素に入ってくる（道筋の最初以外の歩にある） */
  incoming: EmotionTransition[];
  /** この S を降ろす・失う */
  released: EmotionTransition[];
  lost: EmotionTransition[];
}

/** ある要素（S かループ図の節）を通る遷移。出ていく・入ってくるに分ける（途中の歩は両方に入る） */
export function transitionsThrough(transitions: EmotionTransition[], id: string): TransitionsThrough {
  const at = (t: EmotionTransition) => t.path.map((x, i) => (stepIds(x).includes(id) ? i : -1)).filter((i) => i >= 0);
  return {
    outgoing: transitions.filter((t) => at(t).some((i) => i < t.path.length - 1)),
    incoming: transitions.filter((t) => at(t).some((i) => i > 0)),
    released: transitions.filter((t) => (t.release ?? []).some((x) => x === id)),
    lost: transitions.filter((t) => (t.loses ?? []).some((x) => x === id)),
  };
}
