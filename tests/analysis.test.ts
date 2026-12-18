import { describe, expect, it } from 'vitest';
import { analyze } from '../src/analysis';
import { buildModelGraph, chainKey, groupByLayer, mentionPattern, neighborsOf, searchElements, transitive } from '../src/analysis/graph';
import { currentModel, type ModelInput } from '../src/analysis/model';
import { findCandidates, RULES, type Candidate } from '../src/analysis/rules';
import { statusMarks, summarize } from '../src/analysis/status';
import { backNav, currentOf, forwardNav, initialExploreNav, pushNav } from '../src/ui/exploreNav';

const base = currentModel();
/** いまのモデルの写しに、規則が読む部分だけ差し替える（ユーザーがモデルを編集しても壊れないように） */
const fixture = (over: Partial<ModelInput>): ModelInput => ({ ...base, ...over });
const byKey = (cs: Candidate[], key: string) => cs.find((c) => c.key === key);

// 上限管理・補助・主役の規則を確かめるための、シーンまわりの最小の設定
const sceneFixture = fixture({
  sceneScope: {
    ...base.sceneScope,
    S2: { scope: 'limit', note: '長期化すると疲弊・萎縮に転じる。' },
    S3: { scope: 'limit', note: '過度になると評価ハックを生む。' },
    S5: { scope: 'assist', note: '未知の問いは点火にも持続にもなるが、意図的には設計しない。' },
    S6: { scope: 'assist', note: '義憤は強いが偶発的。' },
    S10: { scope: 'assist', note: '関係性（u5）の副産物として育てる。' },
    S8: { scope: 'main', note: '増幅。' },
  },
  controlSceneLinks: [
    { control: 'u1', scene: 'S2', strength: 2 },
    { control: 'u4', scene: 'S3', strength: 2 },
    { control: 'u1', scene: 'S5', strength: 1 },
    { control: 'u3', scene: 'S5', strength: 1 },
    { control: 'u1', scene: 'S6', strength: 1 },
    { control: 'u5', scene: 'S10', strength: 2 },
    { control: 'u3', scene: 'S8', strength: 2 },
    { control: 'u5', scene: 'S8', strength: 1 },
    { control: 'u1', scene: 'S1', strength: 2 },
    { control: 'u2', scene: 'S1', strength: 2 },
  ],
  guardedSceneLinks: [{ scene: 'S3', state: 'T4', note: '承認は上限を管理する。' }],
});

describe('関係のグラフ', () => {
  const g = buildModelGraph(base);

  it('要素のキーは一意で、すべての関係の両端が存在する', () => {
    expect(new Set(g.elements.map((e) => e.id)).size).toBe(g.elements.length);
    for (const r of g.relations) {
      expect(g.byId.has(r.from), `${r.kind} ${r.from}`).toBe(true);
      expect(g.byId.has(r.to), `${r.kind} ${r.to}`).toBe(true);
    }
  });

  it('モデルの主要な集まりがすべて要素になっている', () => {
    const has = (id: string) => g.byId.has(id);
    for (const r of base.requirements) expect(has(r.id)).toBe(true);
    for (const n of base.decompNodes) expect(has(n.id)).toBe(true);
    for (const s of base.scenes) expect(has(s.id)).toBe(true);
    for (const l of base.causalLoops) expect(has(l.id)).toBe(true);
    for (const o of base.openIssues) expect(has(o.id)).toBe(true);
    for (const w of base.workScenes) expect(has(w.id)).toBe(true);
    for (const c of base.contextItems) expect(has(c.id)).toBe(true);
    for (const o of base.ctxObjects) expect(has(o.id)).toBe(true);
    for (const k of base.t1Chain) expect(has(chainKey(k.id))).toBe(true);
  });

  it('RFLP の追跡エッジ（buildTraceGraph）をそのまま含む', () => {
    for (const e of base.traceEdges) {
      expect(g.relations.some((r) => r.from === e.from && r.to === e.to && r.kind === e.kind), `${e.from}→${e.to}`).toBe(true);
    }
  });

  it('u×S の強さ・T→S・上限管理・分解の親子を関係として持つ', () => {
    const fg = buildModelGraph(sceneFixture);
    expect(fg.relations).toContainEqual(expect.objectContaining({ from: 'u1', to: 'S2', kind: 'drive2' }));
    expect(fg.relations).toContainEqual(expect.objectContaining({ from: 'u1', to: 'S5', kind: 'drive1' }));
    expect(fg.relations).toContainEqual(expect.objectContaining({ from: 'T4', to: 'S3', kind: 'guardedScene' }));
    const leaf = base.decompNodes.find((n) => n.level === 3)!;
    const parent = leaf.id.split('.').slice(0, -1).join('.');
    expect(g.relations).toContainEqual(expect.objectContaining({ from: leaf.id, to: parent, kind: 'refine' }));
  });

  it('上流・下流・横に分けて、層ごとにまとめられる', () => {
    const fn = base.functions[0];
    const ns = neighborsOf(g, fn.id);
    // F は満たす要求が上流、担う論理が下流
    for (const r of fn.satisfies) expect(ns.some((n) => n.element.id === r && n.bucket === 'up')).toBe(true);
    const performer = base.logicalSubsystems.find((l) => l.performs.includes(fn.id))!;
    expect(ns.some((n) => n.element.id === performer.id && n.bucket === 'down')).toBe(true);
    const groups = groupByLayer(ns);
    expect(groups.map((x) => x.layer)).toContain('R');
    expect(groups.map((x) => x.layer)).toContain('L');
  });

  it('推移的に辿ると、葉から R0 まで上がれる', () => {
    const leaf = base.decompNodes.find((n) => n.level === 3)!;
    expect(transitive(g, leaf.id, 'up').has('R0')).toBe(true);
  });

  it('本文の ID を拾うとき、T1-A1-1 や T1.2 の中の T1 は拾わない', () => {
    const re = mentionPattern(['T1', 'A1', 'T1-A1-1', 'T1.2', 'S2', 'IF-12']);
    expect('T1-A1-1 と T1.2 を見る'.match(re)).toEqual(['T1-A1-1', 'T1.2']);
    expect('危機感（S2）・IF-12（L1×L2）'.match(re)).toEqual(['S2', 'IF-12']);
    expect('S20 や xS2 は別物'.match(re)).toBeNull();
  });

  it('検索は ID・名前・本文で絞り込める', () => {
    expect(searchElements(g, 'S2').some((e) => e.id === 'S2')).toBe(true);
    expect(searchElements(g, '').length).toBe(g.elements.length);
  });
});

describe('状態の印', () => {
  it('status 項目・本文の印・論点の関連要素を分けて拾う', () => {
    const m = fixture({
      requirements: base.requirements.map((r) =>
        r.id === 'C1' ? { ...r, status: 'provisional' as const, statusNote: '暫定。' } : r.id === 'C2' ? { ...r, status: undefined, statusNote: undefined, verification: '係数は仮置き。' } : r,
      ),
      openIssues: [{ id: 'OI-9', title: 'テスト', detail: '基準は仮置き。', status: 'provisional', relates: ['C3'] }],
    });
    const g = buildModelGraph(m);
    const marks = statusMarks(m, g);
    expect(marks.get('C1')).toContainEqual(expect.objectContaining({ kind: 'provisional', via: 'status' }));
    expect(marks.get('C2')).toContainEqual(expect.objectContaining({ kind: 'placeholder', via: 'text' }));
    expect(marks.get('C3')).toContainEqual(expect.objectContaining({ kind: 'provisional', via: 'issue', source: 'OI-9' }));
    expect(marks.get('C3')).toContainEqual(expect.objectContaining({ kind: 'placeholder', via: 'issue', source: 'OI-9' }));
    const sum = summarize(m, g, marks).find((s) => s.kind === 'constraint')!;
    expect(sum.marked.provisional).toContain('C1');
    expect(sum.marked.placeholder).toContain('C2');
    expect(sum.inIssues).toEqual(['C3']);
  });

  it('「まだ観測されていない課題」のような語は、未モデル化の印にしない', () => {
    const g = buildModelGraph(base);
    const marks = statusMarks(base, g);
    for (const c of base.contextItems.filter((x) => x.name.includes('まだ'))) {
      expect((marks.get(c.id) ?? []).filter((x) => x.kind === 'open')).toEqual([]);
    }
  });
});

describe('規則：シーンのスコープを読む', () => {
  const cs = findCandidates(sceneFixture);

  it('上限管理（limit）の S に主駆動があり、上限管理のリンクが無ければ「問い」にする（S2 の例）', () => {
    const c = byKey(cs, 'limit-scene:S2')!;
    expect(c.category).toBe('question');
    expect(c.title).toContain('上限');
    const ids = c.reasons.flatMap((r) => r.ids);
    expect(ids).toContain('u1');
    expect(ids).toContain('S2');
    // 上限管理のリンクがどこにあるかも根拠に入る
    expect(c.reasons.some((r) => r.text.includes('T4→S3'))).toBe(true);
  });

  it('上限管理のリンクがあれば「意図どおり」（S3 の例）', () => {
    expect(byKey(cs, 'limit-scene:S3')?.category).toBe('intended');
  });

  it('S2 に上限管理のリンクを置き、T→S の積極的な働きかけから外せば、意図どおりになる', () => {
    const guarded = [...sceneFixture.guardedSceneLinks, { scene: 'S2' as const, state: 'T7' as const, note: '上限を管理する。' }];
    // T1 が S2 を T→S に入れたままなら、「両方で扱っている」問いに変わる
    const both = findCandidates({ ...sceneFixture, guardedSceneLinks: guarded, targetStates: base.targetStates.map((t) => (t.id === 'T1' ? { ...t, scenes: ['S1', 'S2'] } : t)) });
    expect(byKey(both, 'limit-scene:S2')).toBeUndefined();
    expect(byKey(both, 'limit-scene:S2:core')?.category).toBe('question');
    const fixed = findCandidates({ ...sceneFixture, guardedSceneLinks: guarded, targetStates: base.targetStates.map((t) => ({ ...t, scenes: t.scenes.filter((s) => s !== 'S2') })) });
    expect(byKey(fixed, 'limit-scene:S2')?.category).toBe('intended');
  });

  it('補助（assist）で主駆動が無くても「意図的には設計しない」「偶発」なら抜けにしない（S5・S6 の例）', () => {
    expect(byKey(cs, 'assist-scene:S5')?.category).toBe('intended');
    expect(byKey(cs, 'assist-scene:S6')?.category).toBe('intended');
    expect(cs.filter((c) => c.category === 'question' && c.reasons.some((r) => r.ids.includes('S5') || r.ids.includes('S6')) && c.rule === 'assist-scene')).toEqual([]);
  });

  it('補助で主駆動があっても、注記がその u に触れていれば意図どおり（S10 の例）。触れていなければ問い', () => {
    expect(byKey(cs, 'assist-scene:S10')?.category).toBe('intended');
    const other = findCandidates({ ...sceneFixture, sceneScope: { ...sceneFixture.sceneScope, S10: { scope: 'assist', note: '仲間との連帯。' } } });
    expect(byKey(other, 'assist-scene:S10')?.category).toBe('question');
  });

  it('意図の書かれていない補助シーンは問いにする', () => {
    const other = findCandidates({ ...sceneFixture, sceneScope: { ...sceneFixture.sceneScope, S6: { scope: 'assist', note: '強い。' } } });
    expect(byKey(other, 'assist-scene:S6')?.category).toBe('question');
  });

  it('主役（main）の主駆動が1本だけなら問い。2本あれば当てない', () => {
    expect(byKey(cs, 'main-scene:S8')?.category).toBe('question');
    expect(byKey(cs, 'main-scene:S1')).toBeUndefined();
  });
});

describe('規則：ほかのつながり', () => {
  it('T の本文で言及する S が T→S に無ければ問いにする', () => {
    const m = fixture({
      targetStates: base.targetStates.map((t) => (t.id === 'T7' ? { ...t, scenes: [], why: '危機感（S2）が余白を超えると疲弊に転じる。' } : t)),
      guardedSceneLinks: [],
    });
    const c = byKey(findCandidates(m), 't-scene:T7')!;
    expect(c.category).toBe('question');
    expect(c.title).toContain('S2');
  });

  it('葉の制約と T の guards の食い違いを両方向で拾う', () => {
    const t = base.targetStates[0];
    const leaf = base.decompNodes.find((n) => n.level === 3 && n.id.startsWith(`${t.id}.`))!;
    const m = fixture({
      targetStates: base.targetStates.map((x) => (x.id === t.id ? { ...x, guards: ['C2'] } : x)),
      decompNodes: base.decompNodes.map((n) =>
        n.id.startsWith(`${t.id}.`) ? { ...n, constraints: n.id === leaf.id ? (['C1'] as const).slice() : undefined } : n,
      ),
    });
    const c = byKey(findCandidates(m), `constraint-guard:${t.id}`)!;
    expect(c.category).toBe('question');
    expect(c.reasons.some((r) => r.ids.includes(leaf.id) && r.ids.includes('C1'))).toBe(true);
    expect(c.reasons.some((r) => r.ids.includes('C2') && r.text.includes('どの葉にも'))).toBe(true);
  });

  it('どのループにも入らない CLD の節と、減る経路しか無い節を拾う', () => {
    const m = fixture({
      loopNodes: [
        { id: 'u1', label: 'u1', x: 0, y: 0, kind: 'control' },
        { id: 'A', label: '能動行動', x: 0, y: 0, kind: 'output' },
        { id: 'stock', label: '在庫', x: 0, y: 0, kind: 'state' },
        { id: 'tired', label: '疲弊', x: 0, y: 0, kind: 'state' },
      ],
      loopEdges: [
        { from: 'u1', to: 'A', polarity: '+' },
        { from: 'A', to: 'stock', polarity: '-' },
        { from: 'stock', to: 'A', polarity: '+' },
        { from: 'A', to: 'tired', polarity: '+' },
        { from: 'tired', to: 'A', polarity: '-' },
      ],
      causalLoops: [{ id: 'B1', type: 'B', name: '消費', description: '', path: ['A', 'stock', 'A'] }],
    });
    const cs = findCandidates(m);
    expect(byKey(cs, 'cld-node:stock:inflow')?.category).toBe('question');
    expect(byKey(cs, 'cld-node:tired:loop')?.category).toBe('question');
    expect(byKey(cs, 'cld-node:stock:loop')).toBeUndefined();
  });

  it('施策から実現されていない IF を拾い、両端の L を実現する施策を候補に挙げる', () => {
    const itf = base.logicalInterfaces[0];
    const m = fixture({
      traceEdges: base.traceEdges.filter((e) => !(e.kind === 'realize' && e.to === itf.id)),
      physicalElements: [...base.physicalElements, { id: 'P99', name: 'テスト施策', kind: 'mvp', description: '', realizes: [...itf.pair], controlEffects: {}, design: [] }],
    });
    const c = byKey(findCandidates(m), `if-realize:${itf.id}`)!;
    expect(c.category).toBe('question');
    expect(c.reasons.some((r) => r.ids.includes('P99'))).toBe(true);
  });

  it('保留・暫定の要求は、論点に載っていれば「既知」、載っていなければ問い', () => {
    const r0 = base.requirements.find((r) => r.id === 'R0')!;
    const withIssue = fixture({
      requirements: [{ ...r0, status: 'on-hold' }, ...base.requirements.filter((r) => r.id !== 'R0')],
      openIssues: [{ id: 'OI-1', title: 'R0 の検証', detail: '保留。', status: 'on-hold', relates: ['R0'] }],
    });
    expect(byKey(findCandidates(withIssue), 'req-verification:OI-1')?.category).toBe('known');
    const noIssue = fixture({ requirements: [{ ...r0, status: 'on-hold' }, ...base.requirements.filter((r) => r.id !== 'R0')], openIssues: [] });
    expect(byKey(findCandidates(noIssue), 'req-verification:R0:noissue')?.category).toBe('question');
  });

  it('別の集まりで同じ ID があれば問いにする（T1 の連鎖と失敗モード）', () => {
    const m = fixture({
      t1Chain: [{ id: 'X1', label: '重複', detail: '', aspects: ['A1'] }],
    });
    const c = findCandidates(m).find((x) => x.rule === 'dup-code' && x.title.includes('X1'));
    expect(c?.category).toBe('question');
  });
});

describe('いまのモデルに当てる', () => {
  const a = analyze();

  it('すべての規則が動き、根拠の ID はすべて「辿る」で開ける', () => {
    expect(RULES.length).toBeGreaterThan(10);
    for (const c of a.candidates) {
      expect(c.reasons.length, c.key).toBeGreaterThan(0);
      for (const r of c.reasons) for (const id of r.ids) expect(a.g.byId.has(id), `${c.key}: ${id}`).toBe(true);
      for (const o of c.issues) expect(a.g.byId.has(o), `${c.key}: ${o}`).toBe(true);
    }
    expect(new Set(a.candidates.map((c) => c.key)).size).toBe(a.candidates.length);
  });

  it('意図どおりのもの（主駆動の無い補助シーン）は、問いとして出さない', () => {
    for (const s of base.scenes) {
      const sc = base.sceneScope[s.id];
      const hasMain = base.controlSceneLinks.some((l) => l.scene === s.id && l.strength === 2);
      if (sc.scope !== 'assist' || hasMain || !/意図的には設計しない|偶発|副産物|依存しない/.test(sc.note)) continue;
      expect(a.candidates.filter((c) => c.rule === 'assist-scene' && c.category === 'question' && c.reasons.some((r) => r.ids.includes(s.id)))).toEqual([]);
    }
  });

  it('層ごとの集計の合計は要素数と一致する', () => {
    expect(a.summary.reduce((n, s) => n + s.total, 0)).toBe(a.g.elements.length);
    for (const s of a.summary) expect(s.designed).toBeLessThanOrEqual(s.total);
  });
});

describe('辿る画面の履歴', () => {
  it('進む・戻る・新しい要素で進む履歴を捨てる', () => {
    let n = pushNav(pushNav(initialExploreNav, 'T1'), 'F1');
    expect(currentOf(n)).toBe('F1');
    n = backNav(n);
    expect(currentOf(n)).toBe('T1');
    n = forwardNav(n);
    expect(currentOf(n)).toBe('F1');
    n = pushNav(backNav(backNav(n)), 'S2');
    expect(n.stack).toEqual([initialExploreNav.stack[0], 'S2']);
    expect(pushNav(n, 'S2')).toBe(n);
  });
});
