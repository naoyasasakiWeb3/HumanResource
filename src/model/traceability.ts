import { controls, controlSceneLinks } from './controls';
import { causalLoops, loopEdges, loopNodes } from './loops';
import { physicalElements } from './physical';
import { functions, logicalInterfaces, logicalSubsystems, requirements } from './rflp';
import { aspects, contextItems, knownFailures, t1Chain } from './context';
import { ctxObjects, itemRefs, workScenes } from './contextObjects';
import { validateDecomposition } from './decomposition';
import { openIssues } from './openIssues';
import { scenes } from './scenes';
import { disturbances, guardedSceneLinks, sceneScope, stateLinks, statesOfScene, targetStates } from './scope';

export const requirementKindLabel = { objective: '最上位目的', requirement: 'システム要求', constraint: '制約' } as const;

export type TraceLayer = 'R' | 'F' | 'L' | 'M' | 'P';

export interface TraceNode {
  id: string;
  layer: TraceLayer;
  label: string;
  sub?: string;
}

export interface TraceEdge {
  from: string;
  to: string;
  kind: 'derive' | 'satisfy' | 'perform' | 'hold' | 'interface' | 'realize';
}

const physicalLinks = (p: (typeof physicalElements)[number]) => {
  const ids = new Set<string>(Object.keys(p.controlEffects));
  for (const pulse of p.pulses ?? []) ids.add(pulse.control);
  for (const e of p.design) {
    for (const itf of logicalInterfaces) if (itf.simParams.includes(e.param)) ids.add(itf.id);
  }
  const covered = new Set<string>();
  for (const id of ids) {
    controls.find((u) => u.id === id)?.logical.forEach((l) => covered.add(l));
    logicalInterfaces.find((i) => i.id === id)?.pair.forEach((l) => covered.add(l));
  }
  for (const l of p.realizes) if (!covered.has(l)) ids.add(l);
  return [...ids];
};

/** R ← F ← L ← (u / IF) ← P の追跡グラフ。M 層は操作量 u とインターフェース IF。 */
export function buildTraceGraph(): { nodes: TraceNode[]; edges: TraceEdge[] } {
  const nodes: TraceNode[] = [
    ...requirements.map<TraceNode>((r) => ({ id: r.id, layer: 'R', label: r.name, sub: requirementKindLabel[r.kind] })),
    ...functions.map<TraceNode>((f) => ({ id: f.id, layer: 'F', label: f.name, sub: f.nameEn })),
    ...logicalSubsystems.map<TraceNode>((l) => ({ id: l.id, layer: 'L', label: l.name, sub: l.scope })),
    ...controls.map<TraceNode>((u) => ({ id: u.id, layer: 'M', label: u.name, sub: '操作量' })),
    ...logicalInterfaces.map<TraceNode>((i) => ({ id: i.id, layer: 'M', label: `${i.pair[0]} × ${i.pair[1]}`, sub: 'インターフェース' })),
    ...physicalElements.map<TraceNode>((p) => ({ id: p.id, layer: 'P', label: p.name, sub: p.kind })),
  ];
  const edges: TraceEdge[] = [
    ...requirements.filter((r) => r.parent).map<TraceEdge>((r) => ({ from: r.id, to: r.parent!, kind: 'derive' })),
    ...functions.flatMap((f) => f.satisfies.map<TraceEdge>((r) => ({ from: f.id, to: r, kind: 'satisfy' }))),
    ...logicalSubsystems.flatMap((l) => l.performs.map<TraceEdge>((f) => ({ from: l.id, to: f, kind: 'perform' }))),
    ...controls.flatMap((u) => u.logical.map<TraceEdge>((l) => ({ from: u.id, to: l, kind: 'hold' }))),
    ...logicalInterfaces.flatMap((i) => i.pair.map<TraceEdge>((l) => ({ from: i.id, to: l, kind: 'interface' }))),
    ...physicalElements.flatMap((p) => physicalLinks(p).map<TraceEdge>((m) => ({ from: p.id, to: m, kind: 'realize' }))),
  ];
  return { nodes, edges };
}

/** あるノードから上流（要求側）と下流（実装側）へ辿れる全ノード */
export function traceClosure(id: string, edges: TraceEdge[]): Set<string> {
  const result = new Set<string>([id]);
  const walk = (start: string, dir: 'up' | 'down') => {
    const stack = [start];
    while (stack.length) {
      const cur = stack.pop()!;
      for (const e of edges) {
        const [a, b] = dir === 'up' ? [e.from, e.to] : [e.to, e.from];
        if (a === cur && !result.has(b)) {
          result.add(b);
          stack.push(b);
        }
      }
    }
  };
  walk(id, 'up');
  walk(id, 'down');
  return result;
}

export interface ValidationIssue {
  severity: 'error' | 'warning';
  message: string;
}

/** モデルの整合性・網羅性チェック（MBSE のトレーサビリティ検証） */
export function validateModel(): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const err = (message: string) => issues.push({ severity: 'error', message });
  const warn = (message: string) => issues.push({ severity: 'warning', message });

  for (const r of requirements) {
    if (r.kind === 'objective') {
      if (!requirements.some((x) => x.parent === r.id)) err(`${r.id}（最上位目的）から導出されたシステム要求がない`);
    } else if (!functions.some((f) => f.satisfies.includes(r.id))) err(`${r.id} を満たす機能がない`);
    if (r.parent && !requirements.some((x) => x.id === r.parent)) err(`${r.id} の導出元 ${r.parent} が存在しない`);
  }
  for (const t of targetStates) {
    const req = requirements.find((r) => r.id === t.id);
    if (!req || req.kind !== 'requirement' || req.parent !== 'R0') err(`${t.id} が R0 から導出されたシステム要求として定義されていない`);
  }
  for (const f of functions) {
    if (!logicalSubsystems.some((l) => l.performs.includes(f.id))) err(`${f.id} が論理サブシステムに割り当てられていない`);
    if (!controls.some((u) => u.functions.includes(f.id))) err(`${f.id} を担う操作量がない`);
  }
  for (const l of logicalSubsystems) {
    if (!controls.some((u) => u.logical.includes(l.id))) err(`${l.id} が保持する操作量がない`);
    const mvp = physicalElements.filter((p) => p.kind === 'mvp' && p.realizes.includes(l.id));
    if (mvp.length === 0) err(`${l.id} を実現する MVP 施策がない`);
  }
  for (const u of controls) {
    if (!controlSceneLinks.some((k) => k.control === u.id)) err(`${u.id} が駆動するシーンがない`);
    if (!physicalElements.some((p) => p.kind === 'mvp' && (p.controlEffects[u.id] ?? 0) > 0)) err(`${u.id} を操作する MVP 施策がない`);
  }
  for (const s of scenes) {
    if (!controlSceneLinks.some((k) => k.scene === s.id)) warn(`${s.id}（${s.name}）を駆動する制御対象がない`);
  }
  for (const f of functions) {
    if (!f.satisfies.some((id) => targetStates.some((t) => t.id === id))) err(`${f.id} が満たすシステム要求 T がない`);
  }
  for (const r of requirements.filter((x) => x.kind === 'constraint')) {
    if (!targetStates.some((t) => t.guards.includes(r.id))) err(`制約 ${r.id} が守る人の目標状態がない`);
  }
  for (const t of targetStates) {
    if (!stateLinks.some((l) => l.state === t.id)) err(`${t.id}（${t.name}）を駆動する制御対象がない`);
    for (const s of t.scenes) if (!scenes.some((x) => x.id === s)) err(`${t.id} が存在しないシーン ${s} を参照`);
  }
  for (const s of scenes) {
    if (!sceneScope[s.id]) err(`${s.id}（${s.name}）のスコープ区分が未定義`);
  }
  for (const s of scenes) {
    if (statesOfScene(s.id).length === 0) err(`${s.id}（${s.name}）がどの目標状態にも接続されていない`);
  }
  for (const g of guardedSceneLinks) {
    if (sceneScope[g.scene].scope !== 'limit') err(`${g.scene} は上限管理シーンではないのに上限管理リンクを持つ`);
  }
  for (const d of disturbances) {
    if (d.states.length === 0) err(`${d.id} が影響する目標状態を持たない`);
  }
  const aspectIds = new Set(aspects.map((a) => a.id));
  const itemIds = new Set(contextItems.map((c) => c.id));
  for (const c of contextItems) {
    if (!aspectIds.has(c.aspect)) err(`コンテキスト ${c.id} が存在しない側面 ${c.aspect} を参照`);
    if (!c.id.startsWith(`${c.state}-${c.aspect}-`)) err(`コンテキスト ${c.id} の ID が、状態・側面と一致しない`);
    for (const l of c.links) if (/^T\d-A\d-\d+$/.test(l) && !itemIds.has(l)) err(`コンテキスト ${c.id} のリンク先 ${l} が存在しない`);
  }
  for (const a of aspects) {
    if (!contextItems.some((c) => c.aspect === a.id)) warn(`側面 ${a.id}（${a.name}）にコンテキストが1つもない`);
    if (![...t1Chain, ...knownFailures].some((x) => x.aspects.includes(a.id))) warn(`側面 ${a.id}（${a.name}）が、連鎖にも既知の失敗モードにも使われていない（必要性の根拠が弱い）`);
  }
  for (const x of [...t1Chain, ...knownFailures]) {
    if (x.aspects.length === 0) err(`${x.id} がどの側面にも対応していない（十分性の漏れ）`);
  }
  for (const r of requirements.filter((x) => x.status)) {
    if (!openIssues.some((o) => o.relates.includes(r.id))) err(`${r.id} は保留・暫定だが、論点一覧に載っていない`);
  }
  for (const o of openIssues) for (const id of o.relates) if (!requirements.some((r) => r.id === id)) err(`論点 ${o.id} が存在しない要求 ${id} を参照`);
  // ---- コンテキスト：オブジェクトと業務場面 ----
  const objIds = new Set(ctxObjects.map((o) => o.id));
  if (objIds.size !== ctxObjects.length) err('コンテキストのオブジェクト ID が重複している');
  const validVars = new Set<string>([
    ...controls.map((u) => u.id),
    ...logicalInterfaces.map((i) => i.id),
    ...scenes.map((x) => x.id),
    ...targetStates.map((t) => t.id),
    'B1',
    'C3',
  ]);
  for (const o of ctxObjects) for (const v of o.carries) if (!validVars.has(v)) err(`オブジェクト ${o.id} が運ぶ変数 ${v} がモデルに存在しない`);
  for (const sc of workScenes) {
    const ends = new Set<string>();
    for (const f of sc.flows) {
      if (!objIds.has(f.from) || !objIds.has(f.to)) err(`場面 ${sc.id} のやりとり ${f.from}→${f.to} が未定義のオブジェクトを参照`);
      ends.add(f.from);
      ends.add(f.to);
      for (const v of f.carries) if (!validVars.has(v)) err(`場面 ${sc.id} のやりとりが運ぶ変数 ${v} がモデルに存在しない`);
    }
    ends.delete('member');
    if (ends.size !== sc.ring.length || sc.ring.some((id) => !ends.has(id))) err(`場面 ${sc.id} の円周上の並びが、やりとりに登場するオブジェクトと一致しない`);
    if (!sc.flows.some((f) => f.from === 'member' || f.to === 'member')) err(`場面 ${sc.id} に、構成員が関わるやりとりがない`);
  }
  for (const o of ctxObjects) {
    if (!workScenes.some((sc) => sc.flows.some((f) => f.from === o.id || f.to === o.id)) && o.id !== 'member') {
      err(`オブジェクト ${o.id}（${o.name}）が、どの業務場面にも登場しない`);
    }
  }
  for (const [item, refs] of Object.entries(itemRefs)) {
    if (!contextItems.some((c) => c.id === item)) err(`itemRefs の ${item} が、コンテキスト項目に存在しない`);
    for (const r of refs) if (!objIds.has(r) && !workScenes.some((sc) => sc.id === r)) err(`itemRefs ${item} の参照先 ${r} が存在しない`);
  }
  for (const c of contextItems) if (!(c.id in itemRefs)) err(`コンテキスト項目 ${c.id} が、オブジェクト／場面との対応表に載っていない`);
  for (const m of validateDecomposition()) err(m);
  const ids = new Set(logicalSubsystems.map((l) => l.id));
  for (let i = 0; i < logicalSubsystems.length; i++) {
    for (let j = i + 1; j < logicalSubsystems.length; j++) {
      const a = logicalSubsystems[i].id;
      const b = logicalSubsystems[j].id;
      if (!logicalInterfaces.some((itf) => itf.pair.includes(a) && itf.pair.includes(b))) warn(`N²：${a}×${b} のインターフェースが未定義`);
    }
  }
  for (const itf of logicalInterfaces) {
    if (!itf.pair.every((p) => ids.has(p))) err(`${itf.id} が存在しない論理サブシステムを参照`);
  }
  const nodeIds = new Set(loopNodes.map((n) => n.id));
  for (const e of loopEdges) {
    if (!nodeIds.has(e.from) || !nodeIds.has(e.to)) err(`CLD エッジ ${e.from}→${e.to} が未定義ノードを参照`);
  }
  for (const loop of causalLoops) {
    let negatives = 0;
    for (let k = 0; k < loop.path.length - 1; k++) {
      const edge = loopEdges.find((e) => e.from === loop.path[k] && e.to === loop.path[k + 1]);
      if (!edge) err(`ループ ${loop.id} のエッジ ${loop.path[k]}→${loop.path[k + 1]} が存在しない`);
      else if (edge.polarity === '-') negatives++;
    }
    const type = negatives % 2 === 0 ? 'R' : 'B';
    if (type !== loop.type) err(`ループ ${loop.id} の極性が ${type} だが ${loop.type} と定義されている`);
  }
  return issues;
}
