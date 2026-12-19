import { describe, expect, it } from 'vitest';
import { toSysML } from '../src/export/sysml';
import { controlSceneLinks } from '../src/model/controls';
import { composeFromMeasures, baselineControls, baselineDesign } from '../src/model/physical';
import { scenes } from '../src/model/scenes';
import { quadrantOrder, sceneDetails } from '../src/model/sceneDetail';
import { conditionItems, ctxObjects, kindOrder, objectOf, scenesOfObject, workScenes, zoneOrder } from '../src/model/contextObjects';
import { aspects, contextItems, contextOf, knownFailures, t1Chain } from '../src/model/context';
import { openIssues } from '../src/model/openIssues';
import { functions, requirements } from '../src/model/rflp';
import { decompFailures, decompNodes, groupsOf, leavesOfGroup, sharedGroups, stateOfNode, validateDecomposition } from '../src/model/decomposition';
import { disturbances, guardedSceneLinks, sceneScope, stateLinks, statesOfScene, targetStates } from '../src/model/scope';
import { buildTraceGraph, traceClosure, validateModel } from '../src/model/traceability';

describe('モデル整合性', () => {
  it('トレーサビリティ・N²・CLD極性にエラーも警告もない', () => {
    expect(validateModel()).toEqual([]);
  });

  it('10シーンが2軸4象限を網羅している', () => {
    const quadrants = new Set(scenes.map((s) => `${s.target}-${s.polarity}`));
    expect(quadrants.size).toBe(4);
    expect(scenes).toHaveLength(10);
  });

  it('u×S マトリクスは設計書どおり（◎10 / ○9）', () => {
    expect(controlSceneLinks.filter((l) => l.strength === 2)).toHaveLength(10);
    expect(controlSceneLinks.filter((l) => l.strength === 1)).toHaveLength(9);
  });

  it('MVP 施策から最上位目的 R0 まで（F → T → R0 を経由して）追跡できる', () => {
    const { edges } = buildTraceGraph();
    for (const p of ['P11', 'P12', 'P13', 'P15', 'P17']) {
      const c = traceClosure(p, edges);
      expect(c.has('R0'), p).toBe(true);
      expect([...c].some((id) => /^T\d$/.test(id)), `${p} は T を経由する`).toBe(true);
    }
  });
});

describe('目的とスコープ', () => {
  it('システム要求 T は8つで、全て R0 から導出され、全機能 F1〜F4 と全制約 C1〜C3 に接続している', () => {
    expect(targetStates).toHaveLength(8);
    const r0 = requirements.find((r) => r.id === 'R0')!;
    expect(r0.kind).toBe('objective');
    for (const t of targetStates) {
      const req = requirements.find((r) => r.id === t.id)!;
      expect(req.kind, t.id).toBe('requirement');
      expect(req.parent, t.id).toBe('R0');
      expect(functions.some((f) => f.satisfies.includes(t.id)), `${t.id} を満たす機能`).toBe(true);
      expect(t.observables.length, `${t.id} の観測指標`).toBeGreaterThan(0);
    }
    for (const f of functions) expect(f.satisfies.some((id) => targetStates.some((t) => t.id === id)), f.id).toBe(true);
    for (const c of ['C1', 'C2', 'C3']) expect(targetStates.some((t) => t.guards.includes(c as never))).toBe(true);
  });

  it('S は要求ではない：要求の一覧に S1〜S10 は含まれない', () => {
    for (const r of requirements) expect(r.id).not.toMatch(/^S\d/);
  });

  it('u×S マトリクスの全リンクが、シーンに働きかける T と u の因果（直接または間接）として取り込まれている', () => {
    for (const l of controlSceneLinks) {
      for (const t of targetStates.filter((x) => x.scenes.includes(l.scene))) {
        const link = stateLinks.find((x) => x.control === l.control && x.state === t.id);
        expect(link, `${l.control}→${l.scene} が ${t.id} に未反映`).toBeDefined();
      }
    }
  });

  it('u→T の直接リンク（◎）は、検証指標の定義に対応する11本', () => {
    const direct = stateLinks.filter((l) => l.strength === 2).map((l) => `${l.control}>${l.state}`).sort();
    expect(direct).toEqual(['u1>T1', 'u2>T2', 'u2>T6', 'u3>T2', 'u3>T3', 'u3>T7', 'u4>T4', 'u4>T6', 'u4>T8', 'u5>T5', 'u5>T8']);
  });

  it('全ての操作量は少なくとも1つの目標状態を駆動する', () => {
    for (const u of ['u1', 'u2', 'u3', 'u4', 'u5']) expect(stateLinks.some((l) => l.control === u)).toBe(true);
  });

  it('10シーンは 主役4・補助3・上限管理3 に分類される', () => {
    const count = (s: string) => Object.values(sceneScope).filter((v) => v.scope === s).length;
    expect([count('main'), count('assist'), count('limit')]).toEqual([4, 3, 3]);
  });

  it('10シーンすべてがいずれかの T に接続され、T2・T7・T8 は感情ではなく環境の状態である', () => {
    for (const s of scenes) expect(statesOfScene(s.id).length, s.id).toBeGreaterThan(0);
    expect(targetStates.filter((t) => t.scenes.length === 0).map((t) => t.id)).toEqual(['T2', 'T7', 'T8']);
    expect(Object.keys(sceneDetails).sort()).toEqual(scenes.map((s) => s.id).sort());
  });

  it('T の検証指標の定義文は、感情状態 S を参照しない（S は観測対象）', () => {
    for (const t of targetStates) expect(t.indicator, t.id).not.toMatch(/S\d/);
  });

  it('上限管理リンクは上限管理シーン（S2・S3・S4）のすべてにあり、T が主として働きかける S には含まれない', () => {
    expect(guardedSceneLinks.map((g) => g.scene).sort()).toEqual(['S2', 'S3', 'S4']);
    expect(guardedSceneLinks.map((g) => `${g.state}>${g.scene}`).sort()).toEqual(['T1>S2', 'T4>S3', 'T5>S4']);
    for (const t of targetStates) for (const s of t.scenes) expect(sceneScope[s].scope, `${t.id}→${s}`).not.toBe('limit');
    for (const g of guardedSceneLinks) {
      expect(sceneScope[g.scene].scope).toBe('limit');
      expect(targetStates.find((t) => t.id === g.state)!.scenes).not.toContain(g.scene);
    }
  });

  it('象限の表示順は10シーンを過不足なく含み、シーンの象限と一致する', () => {
    const all = quadrantOrder.flatMap((q) => q.scenes);
    expect([...all].sort()).toEqual(scenes.map((s) => s.id).sort());
    for (const q of quadrantOrder) for (const id of q.scenes) {
      const sc = scenes.find((x) => x.id === id)!;
      expect(`${sc.target}-${sc.polarity}`).toBe(q.key);
    }
  });

  it('主役シーンはゴールデンルートの S1→S8→S7/S9 である', () => {
    const main = Object.entries(sceneScope).filter(([, v]) => v.scope === 'main').map(([k]) => k).sort();
    expect(main).toEqual(['S1', 'S7', 'S8', 'S9']);
  });
});

describe('保留・暫定の明示', () => {
  it('R0 の検証・評価手法は保留、C1〜C3 は暫定として、要求自体に印が付いている', () => {
    expect(requirements.find((r) => r.id === 'R0')!.status).toBe('on-hold');
    for (const c of ['C1', 'C2', 'C3']) expect(requirements.find((r) => r.id === c)!.status, c).toBe('provisional');
    for (const t of ['T1', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'T8']) expect(requirements.find((r) => r.id === t)!.status).toBeUndefined();
  });

  it('保留・暫定の要求は、すべて論点一覧（OI）に載っている', () => {
    for (const r of requirements.filter((x) => x.status)) {
      expect(openIssues.some((o) => o.relates.includes(r.id)), r.id).toBe(true);
    }
    expect(openIssues.find((o) => o.id === 'OI-1')!.status).toBe('on-hold');
  });
});

describe('コンテキスト整理（T1）', () => {
  it('側面は6つで、すべての側面に T1 のコンテキストが3つ以上ある', () => {
    expect(aspects).toHaveLength(6);
    for (const a of aspects) expect(contextOf('T1').filter((c) => c.aspect === a.id).length, a.id).toBeGreaterThanOrEqual(3);
  });

  it('必要性：各側面は、T1 の連鎖か既知の失敗モードのどちらかに使われ、「欠くと決められないこと」を持つ', () => {
    for (const a of aspects) {
      expect([...t1Chain, ...knownFailures].some((x) => x.aspects.includes(a.id)), a.id).toBe(true);
      expect(a.ifMissing.length, a.id).toBeGreaterThan(0);
      expect(a.question.endsWith('？'), a.id).toBe(true);
    }
  });

  it('十分性：T1 成立までの連鎖の全段と、既知の失敗モードの全件が、いずれかの側面に対応する', () => {
    expect(t1Chain).toHaveLength(5);
    for (const x of [...t1Chain, ...knownFailures]) expect(x.aspects.length, x.id).toBeGreaterThan(0);
  });

  it('コンテキスト項目の ID は一意で、ちょうど1つの側面に属する', () => {
    const ids = contextItems.map((c) => c.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const c of contextItems) expect(aspects.filter((a) => a.id === c.aspect)).toHaveLength(1);
  });

  it('他の T と関わる項目（cross）には、T2 との接点（見えるのに動けない）が含まれる', () => {
    const crossT2 = contextItems.filter((c) => c.cross?.includes('T2')).map((c) => c.id);
    expect(crossT2).toEqual(expect.arrayContaining(['T1-A3-5', 'T1-A5-5', 'T1-A6-6']));
  });
});

describe('コンテキスト：オブジェクトと業務場面', () => {
  it('オブジェクトは6種類・3区分に分類され、設計対象は P 層の施策に対応する6件', () => {
    expect(new Set(ctxObjects.map((o) => o.kind))).toEqual(new Set(kindOrder));
    expect(new Set(ctxObjects.map((o) => o.zone))).toEqual(new Set(zoneOrder));
    expect(ctxObjects.filter((o) => o.zone === 'design').map((o) => o.id).sort()).toEqual(
      ['dashboard', 'declaration', 'experiment_slot', 'guardrail', 'issue_owner', 'learning_log'],
    );
  });

  it('人は人物ではなく役割で表され、同じ構成員が場面により上長にも部下にもなることが明記されている', () => {
    expect(objectOf('member').desc).toContain('相対');
    for (const o of ctxObjects.filter((x) => x.kind === 'actor')) expect(o.name, o.id).not.toMatch(/さん|氏/);
  });

  it('業務場面は9つで、1周のループ（W1〜W5）・定常イベント・例外に分かれる', () => {
    expect(workScenes.map((s) => s.id)).toEqual(['W1', 'W2', 'W3', 'W4', 'W5', 'W6', 'W7', 'W8', 'W9']);
    expect(workScenes.filter((s) => s.group === 'loop').map((s) => s.id)).toEqual(['W1', 'W2', 'W3', 'W4', 'W5']);
  });

  it('全オブジェクトが、いずれかの場面に登場する', () => {
    for (const o of ctxObjects) expect(scenesOfObject(o.id).length, o.id).toBeGreaterThan(0);
  });

  it('全場面で T1 との関係が説明されている', () => {
    for (const s of workScenes) {
      expect(s.states, s.id).toContain('T1');
      expect(s.notes.T1?.length ?? 0, s.id).toBeGreaterThan(0);
    }
  });

  it('既存モデルの変数（u・IF）には、それを運ぶオブジェクトが少なくとも1つある', () => {
    for (const v of ['u1', 'u2', 'u3', 'u4', 'u5', 'IF-12', 'IF-13', 'IF-14', 'IF-23', 'IF-24', 'IF-34']) {
      expect(ctxObjects.some((o) => o.carries.includes(v)), v).toBe(true);
    }
  });

  it('オブジェクトに紐づかない項目は、時間的制約・組織の変化・外部の出来事・進行順序の4件だけ', () => {
    expect(conditionItems.sort()).toEqual(['T1-A3-4', 'T1-A6-1', 'T1-A6-5', 'T1-A6-6']);
  });
});

describe('システム要求の3階層の分解', () => {
  const leaves = decompNodes.filter((n) => n.level === 3);

  it('整合性チェックにエラーがない', () => {
    expect(validateDecomposition()).toEqual([]);
  });

  it('第2階層は要求文の語句の数に沿い、T6・T8 は4つ、それ以外は5つ。全体で第2階層38・葉119', () => {
    for (const t of targetStates) expect(groupsOf(t.id).length, t.id).toBe(t.id === 'T6' || t.id === 'T8' ? 4 : 5);
    expect(decompNodes.filter((n) => n.level === 2)).toHaveLength(38);
    expect(leaves).toHaveLength(119);
  });

  it('第2階層は、分ける軸を持ち、葉を2つ以上持つ', () => {
    for (const gr of decompNodes.filter((n) => n.level === 2)) {
      expect(gr.axis, gr.id).toBeTruthy();
      expect(leavesOfGroup(gr.id).length, gr.id).toBeGreaterThanOrEqual(2);
    }
  });

  it('必要性：すべての既知の失敗モードに、対応する葉がある', () => {
    for (const f of decompFailures) expect(leaves.some((n) => n.failures?.includes(f.id)), f.id).toBe(true);
  });

  it('T1 の既存の失敗モード X1〜X8 は、想定した葉に対応する', () => {
    const cover = (fid: string) => leaves.filter((n) => n.failures?.includes(fid)).map((n) => n.id);
    expect(cover('X1')).toContain('T1.2.1');
    expect(cover('X2')).toEqual(expect.arrayContaining(['T1.4.2', 'T1.4.4']));
    expect(cover('X4')).toContain('T1.5.1');
    expect(cover('X8')).toContain('T1.1.4');
  });

  it('既存モデルの失敗モード（prior）で裏づけられる葉は一部にとどまる（残りは分解の中で書き起こした失敗モードだけ）', () => {
    const withPrior = leaves.filter((n) => (n.failures ?? []).some((f) => decompFailures.find((x) => x.id === f)!.origin === 'prior'));
    expect(withPrior.length).toBeGreaterThan(20);
    expect(withPrior.length).toBeLessThan(leaves.length);
  });

  it('T をまたぐ依存は、T 内で閉じず、循環せず、T5 と T2 が他から依存される', () => {
    const deps = leaves.flatMap((n) => (n.dependsOn ?? []).map((d) => ({ from: n.id, to: d })));
    expect(deps.length).toBe(24);
    for (const d of deps) expect(stateOfNode(d.from)).not.toBe(stateOfNode(d.to));
    const target = (t: string) => deps.filter((d) => stateOfNode(d.to) === t).length;
    expect(target('T5')).toBeGreaterThanOrEqual(2);
    expect(target('T2')).toBeGreaterThanOrEqual(2);
  });

  it('共有条件は9つで、すべて2つ以上の T にまたがり、葉は1つの共有条件にしか属さない', () => {
    expect(sharedGroups).toHaveLength(9);
    for (const sg of sharedGroups) expect(new Set(sg.leaves.map(stateOfNode)).size, sg.id).toBeGreaterThanOrEqual(2);
    const all = sharedGroups.flatMap((sg) => sg.leaves);
    expect(new Set(all).size).toBe(all.length);
  });

  it('要求文の語句に沿った分解：T1 は 捉える→届く→気づく→自分ごと→見え続ける', () => {
    expect(groupsOf('T1').map((n) => n.name)).toEqual([
      '課題が捉えられている',
      '課題が日常業務の中で届いている',
      '届いた課題に気づける',
      '自分に関係があると感じられる',
      '課題が見え続けている',
    ]);
  });

  it('制約（C）のタグが付く葉は、非強制・低遅延・自己修復に対応する', () => {
    const tag = (c: string) => leaves.filter((n) => n.constraints?.includes(c as never)).map((n) => n.id);
    expect(tag('C1')).toEqual(['T3.3.1', 'T6.3.1', 'T7.2.1', 'T8.3.2']);
    expect(tag('C2')).toEqual(['T4.3.1']);
    expect(tag('C3')).toEqual(expect.arrayContaining(['T3.3.2', 'T4.5.1', 'T4.5.2', 'T8.1.3']));
  });

  it('「見えるのに動けない」(D7) は、T5 の要求文に含まれないため、T1・T2 に紐づく', () => {
    const d7 = disturbances.find((d) => d.id === 'D7')!;
    expect(d7.states).toEqual(['T1', 'T2']);
  });
});

describe('T8（試した結果から、次の課題が見つかる）と、遷移との照合で足したもの', () => {
  const leaves = decompNodes.filter((n) => n.level === 3);
  const t8 = targetStates.find((t) => t.id === 'T8')!;
  const t8Leaves = leaves.filter((n) => stateOfNode(n.id) === 'T8');

  it('T8 は通り道の T（S を直接起こさない）で、C1・C3 を守り、F1・F3 が満たす', () => {
    expect(t8.scenes).toEqual([]);
    expect(guardedSceneLinks.some((g) => g.state === 'T8')).toBe(false);
    expect(t8.guards).toEqual(['C1', 'C3']);
    expect(functions.filter((f) => f.satisfies.includes('T8')).map((f) => f.id)).toEqual(['F1', 'F3']);
    expect(t8.indicator).toContain('仮置き');
  });

  it('T8 の分解は 振り返る機会→手がかり→自分で見つける→次の試行へ の4つ・葉12で、ID は T8.x.y の形', () => {
    expect(groupsOf('T8').map((n) => n.id)).toEqual(['T8.1', 'T8.2', 'T8.3', 'T8.4']);
    expect(t8Leaves).toHaveLength(12);
    for (const n of t8Leaves) expect(n.id, n.id).toMatch(/^T8\.[1-4]\.\d$/);
  });

  it('T8 の葉は、すべて失敗モード J1〜J12 に1つずつ裏づけられ、J は他の ID と重ならない', () => {
    const js = decompFailures.filter((f) => f.state === 'T8');
    expect(js.map((f) => f.id)).toEqual(Array.from({ length: 12 }, (_, i) => `J${i + 1}`));
    for (const f of js) expect(f.origin, f.id).toBe('derived');
    for (const n of t8Leaves) expect(n.failures?.length, n.id).toBeGreaterThanOrEqual(1);
    const ids = decompFailures.map((f) => f.id);
    expect(new Set(ids).size).toBe(ids.length);
    const other = new Set<string>([
      ...decompNodes.map((n) => n.id),
      ...sharedGroups.map((sg) => sg.id),
      ...disturbances.map((d) => d.id),
      ...requirements.map((r) => r.id),
      ...workScenes.map((w) => w.id),
      ...ctxObjects.map((o) => o.id),
      ...t1Chain.map((c) => c.id),
      ...openIssues.map((o) => o.id),
    ]);
    for (const f of js) expect(other.has(f.id), f.id).toBe(false);
  });

  it('T8 の依存先は、すべて実在する別の T の葉で、余白（T2.4.1・T7.1.1）と反応・記録（T4・T1・T5）を含む', () => {
    const deps = t8Leaves.flatMap((n) => n.dependsOn ?? []);
    for (const d of deps) {
      expect(decompNodes.find((n) => n.id === d)?.level, d).toBe(3);
      expect(stateOfNode(d), d).not.toBe('T8');
    }
    expect(deps).toEqual(expect.arrayContaining(['T2.4.1', 'T7.1.1', 'T4.4.3', 'T4.2.4', 'T1.1.2', 'T5.2.2', 'T5.2.3', 'T3.5.2', 'T2.1.1', 'T2.2.1', 'T1.1.1', 'T1.4.2', 'T2.5.2']));
  });

  it('次に何をするかを問いで返す葉 T8.3.1 は、共有条件 S-3（上長が正解を出さず、問いで返す）に入る', () => {
    expect(sharedGroups.find((sg) => sg.id === 'S-3')!.leaves).toContain('T8.3.1');
  });

  it('u との関係：u4・u5 が直接（◎）、u1・u2・u3 が葉の依存を介した間接（○）', () => {
    const ls = stateLinks.filter((l) => l.state === 'T8');
    expect(ls.filter((l) => l.strength === 2).map((l) => l.control)).toEqual(['u4', 'u5']);
    expect(ls.filter((l) => l.strength === 1).map((l) => `${l.control}:${l.basis}`)).toEqual(['u1:leaf', 'u2:leaf', 'u3:leaf']);
  });

  it('T8 は外乱 D3・D4・D6、業務場面 W5・W6、論点 OI-3 に入り、コンテキストは未着手', () => {
    expect(disturbances.filter((d) => d.states.includes('T8')).map((d) => d.id)).toEqual(['D3', 'D4', 'D6']);
    expect(workScenes.filter((w) => w.states.includes('T8')).map((w) => w.id)).toEqual(['W5', 'W6']);
    expect(openIssues.find((o) => o.id === 'OI-3')!.relates).toContain('T8');
  });

  it('自分で決める範囲が広がる葉 T2.3.4 は、T6.4.2 に依存し、失敗モード Y14 を持つ', () => {
    const n = decompNodes.find((x) => x.id === 'T2.3.4')!;
    expect(n.level).toBe(3);
    expect(n.dependsOn).toEqual(['T6.4.2']);
    expect(n.failures).toEqual(['Y14']);
    expect(decompFailures.find((f) => f.id === 'Y14')!.state).toBe('T2');
  });

  it('危機感 S2 は T1 が積極的に狙う S ではなく、T1 の上限管理つきのリンクで、上限の中身は T7.3 が持つ', () => {
    expect(targetStates.find((t) => t.id === 'T1')!.scenes).not.toContain('S2');
    const g = guardedSceneLinks.find((x) => x.scene === 'S2')!;
    expect(g.state).toBe('T1');
    expect(g.note).toContain('T7.3');
    expect(statesOfScene('S2')).toEqual([{ state: 'T1', kind: 'guarded' }]);
  });
});

describe('施策（P層）の合成', () => {
  it('施策なしは現状値', () => {
    expect(composeFromMeasures([])).toEqual({ controls: baselineControls, design: baselineDesign });
  });

  it('アンチパターンは良い設計を上書きする', () => {
    const { design } = composeFromMeasures(['P13', 'P23']);
    expect(design.micromanagement).toBe(0.9);
  });

  it('講話は常時入力ではなく単発入力になる', () => {
    const { controls, design } = composeFromMeasures(['P01']);
    expect(controls.u1).toBe(baselineControls.u1);
    expect(design.pulses).toHaveLength(1);
  });
});

describe('SysML v2 出力', () => {
  it('全要素が出力される', () => {
    const text = toSysML();
    for (const id of ['R0', 'T1', 'T5', 'T6', 'T7', 'T8', 'T8_4_3', 'T2_3_4', 'F4', 'L3', 'u5', 'S10', 'P19', 'IF_13']) expect(text).toContain(id);
  });
});
