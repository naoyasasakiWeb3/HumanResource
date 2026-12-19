import { describe, expect, it } from 'vitest';
import { analyze } from '../src/analysis';
import { buildModelGraph, neighborsOf } from '../src/analysis/graph';
import { currentModel } from '../src/analysis/model';
import {
  backflowsBreaking,
  effectiveStages,
  hypothesesOf,
  hypothesisText,
  stageLinks,
  stageSequences,
  stateTransitionsContaining,
  statePath,
  supportedTransitions,
} from '../src/analysis/stateTransitions';
import { toSysML } from '../src/export/sysml';
import { decompFailures, decompNodes, leavesOfGroup } from '../src/model/decomposition';
import { openIssues } from '../src/model/openIssues';
import { stateLinks, targetStates } from '../src/model/scope';
import { stateTransitionKinds, stateTransitions, sustainedStates, transitionHypotheses } from '../src/model/stateTransitions';
import { transitions } from '../src/model/transitions';

const base = currentModel();
const g = buildModelGraph(base);
/** 状態の遷移を入れる前のモデル（既存の ID と混ざらないかを確かめるため） */
const gWithout = buildModelGraph({ ...base, stateTransitions: [], transitionHypotheses: [] });

const leafIds = new Set(decompNodes.filter((n) => n.level === 3).map((n) => n.id));
const stateIds = new Set<string>(targetStates.map((t) => t.id));
const tpIds = new Set<string>(transitions.map((t) => t.id));
const groupOf = (tp: string) => transitions.find((t) => t.id === tp)?.group;
const ttOf = (id: string) => stateTransitions.find((x) => x.id === id)!;

describe('状態の遷移：ID と参照', () => {
  it('ID は TT-1〜TT-12 で、重複せず、番号が抜けなく続く', () => {
    expect(stateTransitions.map((x) => x.id)).toEqual(Array.from({ length: 12 }, (_, i) => `TT-${i + 1}`));
  });

  it('既存のモデルの ID（TP・R・S・K・D・IF・OI など）と混ざらない', () => {
    for (const x of stateTransitions) {
      expect(gWithout.byCode.has(x.id), x.id).toBe(false);
      expect(g.byCode.get(x.id), x.id).toEqual([x.id]);
    }
  });

  it('段・変種に出てくる葉は、すべて実在する葉（第3階層）', () => {
    for (const tt of stateTransitions) {
      for (const sq of stageSequences(tt)) for (const s of sq.stages) for (const l of s.leaves) expect(leafIds.has(l), `${tt.id} ${l}`).toBe(true);
      for (const v of tt.variants ?? []) for (const s of v.stages) for (const l of s.leaves) expect(leafIds.has(l), `${tt.id} ${v.key} ${l}`).toBe(true);
    }
  });

  it('逆流の TP は実在する逆流（TP-EX）で、崩れる葉は実在する葉か T', () => {
    for (const tt of stateTransitions) {
      for (const b of tt.backflows) {
        expect(tpIds.has(b.exit), `${tt.id} ${b.exit}`).toBe(true);
        expect(groupOf(b.exit), `${tt.id} ${b.exit}`).toBe('exit');
        expect(b.breaks.length, `${tt.id} ${b.exit}`).toBeGreaterThan(0);
        for (const x of b.breaks) expect(leafIds.has(x) || stateIds.has(x), `${tt.id} ${b.exit} ${x}`).toBe(true);
        if (b.variant) expect(tt.variants?.some((v) => v.key === b.variant), `${tt.id} ${b.variant}`).toBe(true);
      }
    }
  });

  it('仮説の TP・TT・変種・選ぶ葉は、すべて実在する', () => {
    for (const h of transitionHypotheses) {
      expect(tpIds.has(h.transition), h.transition).toBe(true);
      expect(h.steps.length, h.transition).toBeGreaterThan(0);
      for (const s of h.steps) {
        const tt = stateTransitions.find((x) => x.id === s.tt);
        expect(tt, `${h.transition} ${s.tt}`).toBeDefined();
        if (s.variant) expect(tt!.variants?.some((v) => v.key === s.variant), `${h.transition} ${s.tt} ${s.variant}`).toBe(true);
        // 段の並びが空の状態の遷移（変種だけを持つ）は、変種の指定が要る
        if (tt!.stages.length === 0) expect(s.variant, `${h.transition} ${s.tt}`).toBeDefined();
        if (s.pick) {
          const anyStage = effectiveStages(tt!, s.variant).find((x) => x.mode === 'any');
          expect(anyStage?.leaves, `${h.transition} ${s.tt} ${s.pick}`).toContain(s.pick);
        }
        if (s.who) expect(groupOf(h.transition), `${h.transition} ${s.who}`).toBe('propagation');
      }
    }
  });
});

describe('状態の遷移：感情の遷移との多対多', () => {
  it('移行・循環・再点火・回復・伝播のすべての感情の遷移に、少なくとも1つの仮説がある', () => {
    const targets = transitions.filter((t) => ['handover', 'cycle', 'reignition', 'recovery', 'propagation'].includes(t.group));
    expect(targets.length).toBe(19);
    for (const t of targets) expect(hypothesesOf(transitionHypotheses, t.id).length, t.id).toBeGreaterThanOrEqual(1);
  });

  it('逆流 TP-EX は仮説の一覧に入れず、すべて、いずれかの状態の遷移の逆流から引ける', () => {
    for (const h of transitionHypotheses) expect(groupOf(h.transition), h.transition).not.toBe('exit');
    for (const t of transitions.filter((x) => x.group === 'exit')) {
      expect(stateTransitions.some((tt) => tt.backflows.some((b) => b.exit === t.id)), t.id).toBe(true);
    }
  });

  it('仮説が1つなら空のラベル、複数なら a・b・c の順で名前を持つ', () => {
    for (const tp of new Set(transitionHypotheses.map((h) => h.transition))) {
      const hs = hypothesesOf(transitionHypotheses, tp);
      if (hs.length === 1) expect(hs[0].label, tp).toBe('');
      else {
        expect(hs.map((h) => h.label), tp).toEqual(['a', 'b', 'c'].slice(0, hs.length));
        for (const h of hs) expect(h.name?.trim().length, `${tp} ${h.label}`).toBeGreaterThan(0);
      }
    }
  });

  it('仮説の数：TP-HO2 は3つ、TP-HO3・TP-HO4・TP-RI3 は2つ、ほかは1つ（全部で24）', () => {
    const count = (tp: string) => transitionHypotheses.filter((h) => h.transition === tp).length;
    expect(count('TP-HO2')).toBe(3);
    for (const tp of ['TP-HO3', 'TP-HO4', 'TP-RI3']) expect(count(tp), tp).toBe(2);
    expect(transitionHypotheses.length).toBe(24);
  });

  it('1つの状態の遷移が、複数の感情の遷移を支える（例：TT-3 は移行・再点火・回復を支える）。どの TT も何かを支えるか、逆流を持つ', () => {
    expect(supportedTransitions(transitionHypotheses, 'TT-3')).toEqual(expect.arrayContaining(['TP-HO1', 'TP-HO2', 'TP-RI1', 'TP-RC2']));
    for (const tt of stateTransitions) expect(supportedTransitions(transitionHypotheses, tt.id).length + tt.backflows.length, tt.id).toBeGreaterThan(0);
  });

  it('仮説の並びを文字にできる（変種・選ぶ葉・誰の側か）', () => {
    const text = (tp: string, label = '') => hypothesisText(transitionHypotheses.find((h) => h.transition === tp && h.label === label)!, stateTransitions);
    expect(text('TP-HO1')).toBe('TT-1 → TT-2 → TT-3 → TT-5');
    expect(text('TP-HO2', 'c')).toBe('TT-1 → TT-3 → TT-4（定例で）');
    expect(text('TP-HO5')).toBe('TT-1 → TT-3 → TT-10（危機） → TT-5');
    expect(text('TP-RC2')).toBe('TT-2（小さく始める） → TT-3（小さく返す）');
    expect(text('TP-PR1')).toBe('TT-8（Aさん） → TT-7（Bさん・T8.2.3）');
  });
});

describe('状態の遷移：段と変種', () => {
  it('種類は 成立・解除・回復 で、TT-10 は解除、TT-11 は回復、ほかは成立。すべて仮説（暫定）', () => {
    expect(stateTransitionKinds.map((k) => k.id)).toEqual(['establish', 'release', 'recover']);
    for (const tt of stateTransitions) {
      expect(tt.kind, tt.id).toBe(tt.id === 'TT-10' ? 'release' : tt.id === 'TT-11' ? 'recover' : 'establish');
      expect(tt.status, tt.id).toBe('provisional');
    }
    const { marks } = analyze();
    for (const tt of stateTransitions) expect(marks.get(tt.id)?.some((x) => x.via === 'status' && x.kind === 'provisional'), tt.id).toBe(true);
  });

  it('段は空でなく、同じ並びの中で同じ葉は1度しか出ない。段の並びが空なのは、変種だけを持つ TT-10', () => {
    for (const tt of stateTransitions) {
      if (tt.stages.length === 0) {
        expect(tt.id).toBe('TT-10');
        expect(tt.variants?.length).toBe(3);
      }
      for (const sq of stageSequences(tt)) {
        const all = sq.stages.flatMap((s) => s.leaves);
        expect(new Set(all).size, `${tt.id} ${sq.variant?.key ?? ''}`).toBe(all.length);
        for (const s of sq.stages) expect(s.leaves.length, tt.id).toBeGreaterThan(0);
      }
    }
  });

  it('変種のキーは TT の中で重複せず、置き換える段の範囲は段の並びの中にある', () => {
    for (const tt of stateTransitions) {
      const keys = (tt.variants ?? []).map((v) => v.key);
      expect(new Set(keys).size, tt.id).toBe(keys.length);
      for (const v of tt.variants ?? []) {
        expect(v.stages.length, `${tt.id} ${v.key}`).toBeGreaterThan(0);
        if (v.replaces) {
          const [a, b] = v.replaces;
          expect(a, `${tt.id} ${v.key}`).toBeGreaterThanOrEqual(0);
          expect(b, `${tt.id} ${v.key}`).toBeGreaterThan(a);
          expect(b, `${tt.id} ${v.key}`).toBeLessThanOrEqual(tt.stages.length);
        }
      }
    }
    // 小さく始める：2段目を置き換える／小さく返す：T4.3.1 の段を T4.3.2 に置き換える
    expect(effectiveStages(ttOf('TT-2'), 'small-start').map((s) => s.leaves)).toEqual([['T2.1.1'], ['T6.2.2', 'T2.2.2']]);
    expect(effectiveStages(ttOf('TT-3'), 'small-return').flatMap((s) => s.leaves)).toEqual(['T4.1.3', 'T4.2.1', 'T4.3.2', 'T4.4.1', 'T4.4.3']);
    expect(effectiveStages(ttOf('TT-4'), 'regular').map((s) => s.leaves)).toEqual([['T4.3.3'], ['T4.4.2']]);
  });

  it('本人の行動を挟む段：TT-3 は「本人が試す」、TT-9 は「失敗する」のあとに始まる', () => {
    expect(ttOf('TT-3').stages[0].action).toBe('本人が試す');
    expect(ttOf('TT-9').stages[0].action).toBe('失敗する');
  });

  it('段と段のつながりの区別：葉の依存と重なる（TT-6・TT-12）、新しい順序（TT-1・TT-3 など）', () => {
    expect(stageLinks(ttOf('TT-6').stages).map((x) => x.kind)).toEqual(['dependsOn', 'order', 'dependsOn', 'order']);
    expect(stageLinks(ttOf('TT-6').stages)[2].deps).toEqual([['T2.3.4', 'T6.4.2']]);
    expect(stageLinks(ttOf('TT-12').stages).map((x) => x.kind)).toEqual(['dependsOn']);
    expect(stageLinks(ttOf('TT-1').stages).map((x) => x.kind)).toEqual(['order']);
    expect(stageLinks(ttOf('TT-7').stages).map((x) => x.kind)).toEqual(['order', 'order', 'order']);
    expect(stageLinks(ttOf('TT-3').stages).map((x) => x.kind)).toEqual(['order', 'order', 'order']);
  });

  it('段に出てくる T の並び（例：TT-6 は T4 → T6 → T2 → T6・T3）', () => {
    expect(statePath(ttOf('TT-6').stages)).toEqual(['T4', 'T6', 'T2', 'T6・T3']);
    expect(statePath(ttOf('TT-1').stages)).toEqual(['T1', 'T1・T2']);
    expect(statePath(ttOf('TT-7').stages)).toEqual(['T8', 'T8・T1']);
    expect(ttOf('TT-1').stages.map((s) => s.leaves)).toEqual([['T1.1.1'], ['T1.4.4', 'T2.1.1', 'T2.2.1', 'T2.3.3']]);
    expect(ttOf('TT-7').stages.at(-1)!.leaves).toEqual(['T8.4.1', 'T8.4.2', 'T1.1.1']);
  });
});

describe('状態の遷移：葉の依存（dependsOn）と段の順序', () => {
  it('依存先は、前の段か同じ段にある（同じ段＝同時に成り立つ）。変種を当てた並びでも同じ', () => {
    // 各 TT の各並びで、ある葉が依存している葉が同じ並びにあるのに、後の段にあるもの
    const violations = stateTransitions.flatMap((tt) =>
      stageSequences(tt).flatMap((sq) =>
        sq.stages.flatMap((s, i) =>
          s.leaves.flatMap((leaf) =>
            (decompNodes.find((n) => n.id === leaf)?.dependsOn ?? []).flatMap((d) => {
              const j = sq.stages.findIndex((x) => x.leaves.includes(d));
              return j > i ? [`${tt.id}${sq.variant ? `（${sq.variant.name}）` : ''}: ${leaf} は ${d} に依存するが、${d} が後の段にある`] : [];
            }),
          ),
        ),
      ),
    );
    expect(violations).toEqual([]);
  });

  it('同時に成り立つ葉の依存は、同じ段に置く（TT-1 の T1.4.4←T2.1.1、TT-7 の T8.4.2←T1.1.1、TT-12 の T8.4.3←T1.4.2）', () => {
    const sameStage = (tt: string, a: string, b: string) => ttOf(tt).stages.some((s) => s.leaves.includes(a) && s.leaves.includes(b));
    expect(sameStage('TT-1', 'T1.4.4', 'T2.1.1')).toBe(true);
    expect(sameStage('TT-7', 'T8.4.2', 'T1.1.1')).toBe(true);
    expect(sameStage('TT-12', 'T8.4.3', 'T1.4.2')).toBe(true);
  });
});

describe('葉 T4.2.5・OI-5', () => {
  it('T4.2.5 は T4.2 の5つ目の葉で、T1.4.2・T8.4.3 に依存し、失敗モード V19 を持つ', () => {
    expect(leavesOfGroup('T4.2').map((n) => n.id)).toEqual(['T4.2.1', 'T4.2.2', 'T4.2.3', 'T4.2.4', 'T4.2.5']);
    const n = decompNodes.find((x) => x.id === 'T4.2.5')!;
    expect(n.dependsOn).toEqual(['T1.4.2', 'T8.4.3']);
    expect(n.failures).toEqual(['V19']);
    const v = decompFailures.find((f) => f.id === 'V19')!;
    expect(v).toMatchObject({ state: 'T4', origin: 'derived', source: 'TT-12／TP-EX8' });
    expect(decompFailures.filter((f) => f.state === 'T4').map((f) => f.id)).toEqual(Array.from({ length: 19 }, (_, i) => `V${i + 1}`));
  });

  it('T4.2.5 は TP-HO3・TP-RI3 の要求（requirement）、TP-EX8 を防ぐ側（supports）', () => {
    const rel = (tp: string) => transitions.find((t) => t.id === tp)!.relations.find((r) => r.ref === 'T4.2.5')?.kind;
    expect(rel('TP-HO3')).toBe('requirement');
    expect(rel('TP-RI3')).toBe('requirement');
    expect(rel('TP-EX8')).toBe('supports');
  });

  it('T4 の u とのリンクは変えていない（u4 が直接＋u×S、u1〜u3 が u×S 経由）', () => {
    expect(stateLinks.filter((l) => l.state === 'T4').map((l) => `${l.control}:${l.basis}`)).toEqual(['u1:matrix', 'u2:matrix', 'u3:matrix', 'u4:both']);
  });

  it('OI-5 にチームの葉の候補を書き足し、保留のまま', () => {
    const oi = openIssues.find((o) => o.id === 'OI-5')!;
    expect(oi.status).toBe('on-hold');
    expect(oi.detail).toContain('個々の試行が、チームの成果としてまとめて意味づけされ、返る');
    expect(oi.detail).toContain('T4.4 の葉の候補');
    expect(decompNodes.some((n) => n.name.includes('チームの成果'))).toBe(false);
  });
});

describe('状態の遷移：辿る・書き出し', () => {
  it('関係のグラフに TT の要素があり、段の葉・支える TP・逆流とつながる', () => {
    for (const tt of stateTransitions) {
      expect(g.byId.get(tt.id)?.layer, tt.id).toBe('TT');
      for (const sq of stageSequences(tt)) for (const s of sq.stages) for (const l of s.leaves) {
        expect(g.relations.some((r) => r.from === tt.id && r.to === l && r.kind === 'ttStage'), `${tt.id} → ${l}`).toBe(true);
      }
      for (const tp of supportedTransitions(transitionHypotheses, tt.id)) {
        expect(g.relations.some((r) => r.from === tt.id && r.to === tp && r.kind === 'ttSupports'), `${tt.id} → ${tp}`).toBe(true);
      }
      for (const b of tt.backflows) expect(g.relations.some((r) => r.from === tt.id && r.to === b.exit && r.kind === 'ttExit'), `${tt.id} → ${b.exit}`).toBe(true);
    }
  });

  it('葉・T を選ぶと、それを段に含む TT と、崩れると起きる逆流が分かる', () => {
    expect(stateTransitionsContaining(stateTransitions, 'T4.2.5').map((x) => x.id)).toEqual(['TT-12']);
    expect(stateTransitionsContaining(stateTransitions, 'T4').map((x) => x.id)).toEqual(['TT-3', 'TT-4', 'TT-6', 'TT-8', 'TT-10', 'TT-12']);
    expect(stateTransitionsContaining(stateTransitions, 'T4.3').map((x) => x.id)).toEqual(['TT-3', 'TT-4']);
    expect(backflowsBreaking(stateTransitions, 'T7.3.2').map((x) => `${x.tt.id}:${x.backflow.exit}`)).toEqual(['TT-10:TP-EX2']);
    // T8 全体が崩れる逆流は、T8 の葉を選んでも出る
    expect(backflowsBreaking(stateTransitions, 'T8.4.2').map((x) => x.backflow.exit)).toContain('TP-EX10');
    const ns = neighborsOf(g, 'T4.2.5').filter((n) => n.element.layer === 'TT');
    expect(ns.map((n) => `${n.element.id}:${n.relation.kind}`)).toEqual(expect.arrayContaining(['TT-12:ttStage', 'TT-12:ttBreaks']));
  });

  it('TP を選ぶと、その仮説の TT が分かる', () => {
    expect(hypothesesOf(transitionHypotheses, 'TP-HO2').map((h) => h.label)).toEqual(['a', 'b', 'c']);
    const ns = neighborsOf(g, 'TP-HO3').filter((n) => n.element.layer === 'TT').map((n) => n.element.id);
    expect(ns).toEqual(expect.arrayContaining(['TT-1', 'TT-2', 'TT-3', 'TT-4', 'TT-12']));
  });

  it('成り立ち続けるべき状態は T5・T7 で、崩れると逆流が起きる', () => {
    expect(sustainedStates.map((x) => x.state)).toEqual(['T5', 'T7']);
    for (const x of sustainedStates) expect(backflowsBreaking(stateTransitions, x.state).length, x.state).toBeGreaterThan(0);
  });

  it('SysML の書き出しに「状態の遷移（仮説）」のパッケージがあり、すべての TT と仮説が載る', () => {
    const s = toSysML();
    expect(s).toContain("package '状態の遷移（仮説）'");
    for (const tt of stateTransitions) expect(s, tt.id).toContain(`// ${tt.id} [`);
    for (const h of transitionHypotheses) expect(s, h.transition).toContain(`// ${h.transition}${h.label ? ` ${h.label}「` : ':'}`);
    expect(s).toContain('T4_2_5');
  });
});
