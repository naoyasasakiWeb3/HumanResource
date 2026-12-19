import { kindLabel as objectKindLabel, zoneLabel } from '../model/contextObjects';
import { physicalKindLabel } from '../model/physical';
import { roleLabel } from '../model/scenes';
import { sceneScopeLabel } from '../model/scope';
import { requirementKindLabel } from '../model/traceability';
import { transitionExternalRefs, transitionRelationKindLabel } from '../model/transitions';
import type { ModelInput } from './model';
import { effectiveStages, hypothesisLabel, hypothesisText, stagesText, variantOf } from './stateTransitions';
import { flowText, outcomeLabels, stepIds } from './transitions';

/* ------------------------------------------------------------------ */
/* 層と要素                                                               */
/* ------------------------------------------------------------------ */

export type LayerId = 'R' | 'D' | 'FM' | 'F' | 'L' | 'M' | 'P' | 'S' | 'TP' | 'TT' | 'CLD' | 'CTX' | 'OI';

/** 表示順（目的の側 → 手段・詳細の側 → 人の内側 → 周囲 → 論点） */
export const LAYERS: { id: LayerId; name: string }[] = [
  { id: 'R', name: '目的・要求・制約' },
  { id: 'D', name: '要求の分解' },
  { id: 'FM', name: '既知の失敗モード・阻害要因' },
  { id: 'F', name: '機能 F' },
  { id: 'L', name: '論理サブシステム L' },
  { id: 'M', name: '操作量 u ／ インターフェース IF' },
  { id: 'P', name: '施策 P' },
  { id: 'S', name: '感情状態 S（人の内側の状態）' },
  { id: 'TP', name: '感情の遷移（仮説）' },
  { id: 'TT', name: '状態の遷移（仮説）' },
  { id: 'CLD', name: '因果ループ' },
  { id: 'CTX', name: 'コンテキスト' },
  { id: 'OI', name: '論点 OI' },
];

export const layerName = (id: LayerId) => LAYERS.find((l) => l.id === id)!.name;

export type ElementKind =
  | 'objective'
  | 'requirement'
  | 'constraint'
  | 'condition'
  | 'leaf'
  | 'shared'
  | 'failure'
  | 'disturbance'
  | 'function'
  | 'logical'
  | 'control'
  | 'interface'
  | 'physical'
  | 'scene'
  | 'transitionGroup'
  | 'transition'
  | 'stateTransition'
  | 'loop'
  | 'loopNode'
  | 'aspect'
  | 'contextItem'
  | 'object'
  | 'workScene'
  | 'chainStep'
  | 'issue';

export const elementKindLabel: Record<ElementKind, string> = {
  objective: '最上位目的',
  requirement: 'システム要求',
  constraint: '制約',
  condition: '成立条件（第2階層）',
  leaf: '具体要求（葉）',
  shared: '共有条件',
  failure: '既知の失敗モード',
  disturbance: '阻害要因',
  function: '機能',
  logical: '論理サブシステム',
  control: '操作量 u',
  interface: 'インターフェース IF',
  physical: '施策',
  scene: '感情状態 S',
  transitionGroup: '遷移の群',
  transition: '遷移',
  stateTransition: '状態の遷移',
  loop: '因果ループ',
  loopNode: 'ループの節',
  aspect: 'コンテキストの側面',
  contextItem: 'コンテキスト項目',
  object: 'コンテキストのオブジェクト',
  workScene: '業務場面',
  chainStep: 'T1 の連鎖',
  issue: '論点',
};

/** 層の中での並び順 */
export const KIND_ORDER: ElementKind[] = [
  'objective',
  'requirement',
  'constraint',
  'condition',
  'leaf',
  'shared',
  'failure',
  'disturbance',
  'function',
  'logical',
  'control',
  'interface',
  'physical',
  'scene',
  'transitionGroup',
  'transition',
  'stateTransition',
  'loop',
  'loopNode',
  'aspect',
  'contextItem',
  'chainStep',
  'object',
  'workScene',
  'issue',
];

export interface ModelElement {
  /** 画面内で一意のキー。ほとんどはモデルの ID そのもの */
  id: string;
  /** モデルに書かれている ID */
  code: string;
  kind: ElementKind;
  layer: LayerId;
  name: string;
  sub?: string;
  /** 詳細欄に出す本文（見出し, 本文）。本文の印（仮置き・暫定など）や ID の言及もここから拾う */
  texts: [string, string][];
}

/* ------------------------------------------------------------------ */
/* 関係                                                                  */
/* ------------------------------------------------------------------ */

export type RelKind =
  | 'derive'
  | 'satisfy'
  | 'perform'
  | 'hold'
  | 'interface'
  | 'realize'
  | 'uFunction'
  | 'refine'
  | 'dependsOn'
  | 'leafConstraint'
  | 'failure'
  | 'shared'
  | 'tScene'
  | 'guardedScene'
  | 'guards'
  | 'drive2'
  | 'drive1'
  | 'stateLink'
  | 'failAffects'
  | 'ifParam'
  | 'disturb'
  | 'loopMember'
  | 'cld'
  | 'relates'
  | 'tpGroup'
  | 'tpFrom'
  | 'tpVia'
  | 'tpTo'
  | 'tpRelease'
  | 'tpKeep'
  | 'tpLose'
  | 'tpRef'
  | 'ttStage'
  | 'ttBreaks'
  | 'ttExit'
  | 'ttSupports'
  | 'itemState'
  | 'itemAspect'
  | 'itemLink'
  | 'itemCross'
  | 'itemRef'
  | 'carries'
  | 'objLogical'
  | 'wState'
  | 'appears'
  | 'wCarries'
  | 'chainState'
  | 'aspectOf'
  | 'mention';

/**
 * dir: 'up' は、to の側が目的（上流）・from の側が手段や詳細（下流）であることを表す。
 * 'side' は、どちらが上流ともいえない横のつながり（依存・所属・論点・言及など）。
 */
export const relKindInfo: Record<RelKind, { label: string; dir: 'up' | 'side' }> = {
  derive: { label: '導出（derive）', dir: 'up' },
  satisfy: { label: '満たす（satisfy）', dir: 'up' },
  perform: { label: '担う（perform / allocate）', dir: 'up' },
  hold: { label: '保持する（u を論理が保持）', dir: 'up' },
  interface: { label: 'つなぐ（IF の両端）', dir: 'up' },
  realize: { label: '実現する（realize）', dir: 'up' },
  uFunction: { label: '機能を担う操作量', dir: 'up' },
  refine: { label: '分解（親 ← 子）', dir: 'up' },
  dependsOn: { label: '依存（dependsOn）', dir: 'side' },
  leafConstraint: { label: '関連する制約（暫定）', dir: 'side' },
  failure: { label: '既知の失敗モード（満たされないと起きる）', dir: 'up' },
  shared: { label: '共有条件', dir: 'side' },
  tScene: { label: 'T→S（働きかける S・仮説）', dir: 'up' },
  guardedScene: { label: 'T→S（上限管理つき・guardedSceneLinks）', dir: 'up' },
  guards: { label: '守る制約（guards）', dir: 'side' },
  drive2: { label: '◎ 主駆動（u×S）', dir: 'up' },
  drive1: { label: '○ 補助（u×S）', dir: 'up' },
  stateLink: { label: 'u→T（stateLinks）', dir: 'up' },
  failAffects: { label: '失敗モードの影響先（failureAffects）', dir: 'side' },
  ifParam: { label: 'IF の品質を表すパラメータ（simParams）', dir: 'side' },
  disturb: { label: '損なう（阻害要因 D）', dir: 'side' },
  loopMember: { label: 'ループの経路に含む', dir: 'side' },
  cld: { label: 'CLD の因果', dir: 'side' },
  relates: { label: '論点の関連（relates）', dir: 'side' },
  tpGroup: { label: '遷移の群', dir: 'side' },
  tpFrom: { label: '遷移の出発（仮説）', dir: 'side' },
  tpVia: { label: '遷移の経由（仮説）', dir: 'side' },
  tpTo: { label: '遷移の行き先（仮説）', dir: 'side' },
  tpRelease: { label: '遷移で降ろす S（仮説）', dir: 'side' },
  tpKeep: { label: '遷移のあとも続く S（仮説）', dir: 'side' },
  tpLose: { label: '遷移で失う S（仮説）', dir: 'side' },
  tpRef: { label: '遷移と既存要素の関係', dir: 'side' },
  ttStage: { label: '状態の遷移の段（仮説）', dir: 'side' },
  ttBreaks: { label: '崩れると逆流が起きる葉（仮説）', dir: 'side' },
  ttExit: { label: '崩れると起きる逆流（仮説）', dir: 'side' },
  ttSupports: { label: '感情の遷移を支える（仮説）', dir: 'side' },
  itemState: { label: 'コンテキストの対象（T）', dir: 'up' },
  itemAspect: { label: '側面', dir: 'side' },
  itemLink: { label: '関連要素（links）', dir: 'side' },
  itemCross: { label: '他の T にも関わる（cross）', dir: 'side' },
  itemRef: { label: '対応するオブジェクト・場面（itemRefs）', dir: 'side' },
  carries: { label: '運ぶ（carries）', dir: 'up' },
  objLogical: { label: '関連する論理（logical）', dir: 'up' },
  wState: { label: '関わる要求（業務場面）', dir: 'up' },
  appears: { label: '場面に登場する', dir: 'side' },
  wCarries: { label: '場面のやりとりが運ぶ', dir: 'up' },
  chainState: { label: 'T1 が成立するまでの連鎖', dir: 'up' },
  aspectOf: { label: '支える側面', dir: 'side' },
  mention: { label: '本文で言及', dir: 'side' },
};

export interface Relation {
  from: string;
  to: string;
  kind: RelKind;
  note?: string;
}

export interface ModelGraph {
  elements: ModelElement[];
  byId: Map<string, ModelElement>;
  /** モデルの ID → 要素のキー（同じ ID が複数の集まりにあれば複数） */
  byCode: Map<string, string[]>;
  relations: Relation[];
}

const basisLabel = { direct: '直接（指標を決める）', matrix: '間接（u×S 経由）', latent: '間接（潜在状態経由）', leaf: '間接（葉の依存経由）', both: '直接＋u×S' } as const;

/** T1 の連鎖 K1〜K5 は、T6 の失敗モード K1〜K12 と ID が重なるため、キーを分ける */
export const chainKey = (id: string) => `T1連鎖:${id}`;

const t = (label: string, text: string | undefined | null): [string, string][] => (text ? [[label, text]] : []);

/* ------------------------------------------------------------------ */
/* 構築                                                                  */
/* ------------------------------------------------------------------ */

export function buildModelGraph(m: ModelInput): ModelGraph {
  const elements: ModelElement[] = [];
  const add = (e: ModelElement) => elements.push(e);

  // ---- R ----
  for (const r of m.requirements) {
    const ts = m.targetStates.find((x) => x.id === r.id);
    add({
      id: r.id,
      code: r.id,
      kind: r.kind,
      layer: 'R',
      name: r.name,
      sub: requirementKindLabel[r.kind],
      texts: [
        ...t('内容', r.text),
        ...t('人の状態', ts?.definition),
        ...t('なぜ必要か', ts?.why),
        ...t('検証指標', ts?.indicator),
        ...t('検証', r.verification),
        ...t('状態の注記', r.statusNote),
      ],
    });
  }
  // ---- D ----
  for (const n of m.decompNodes) {
    add({
      id: n.id,
      code: n.id,
      kind: n.level === 2 ? 'condition' : 'leaf',
      layer: 'D',
      name: n.name,
      sub: n.level === 2 ? `分ける軸：${n.axis ?? '—'}` : undefined,
      texts: [],
    });
  }
  for (const s of m.sharedGroups) add({ id: s.id, code: s.id, kind: 'shared', layer: 'D', name: s.name, texts: [] });
  // ---- FM ----
  for (const f of m.decompFailures) {
    add({
      id: f.id,
      code: f.id,
      kind: 'failure',
      layer: 'FM',
      name: f.label,
      sub: `${f.state}・${f.origin === 'prior' ? '既存モデル由来（prior）' : '分解で書き起こし（derived）'}`,
      texts: [['出典', f.source]],
    });
  }
  for (const d of m.disturbances) {
    add({ id: d.id, code: d.id, kind: 'disturbance', layer: 'FM', name: d.label, texts: [['仕組み', d.mechanism], ['対応', d.ref]] });
  }
  // ---- F / L ----
  for (const f of m.functions) add({ id: f.id, code: f.id, kind: 'function', layer: 'F', name: f.name, sub: f.nameEn, texts: [['内容', f.description]] });
  for (const l of m.logicalSubsystems) add({ id: l.id, code: l.id, kind: 'logical', layer: 'L', name: l.name, sub: l.scope, texts: [] });
  // ---- M ----
  for (const u of m.controls) {
    add({ id: u.id, code: u.id, kind: 'control', layer: 'M', name: u.name, sub: u.nameEn, texts: [['内容', u.description], ['失敗モード', u.failureMode]] });
  }
  for (const i of m.logicalInterfaces) {
    add({
      id: i.id,
      code: i.id,
      kind: 'interface',
      layer: 'M',
      name: `${i.pair[0]} × ${i.pair[1]}`,
      sub: i.source === 'given' ? '元の設計（given）' : 'N² 分析で補完（derived）',
      texts: [['失敗モード', i.failureMode], ['設計解', i.design]],
    });
  }
  // ---- P ----
  for (const p of m.physicalElements) {
    add({ id: p.id, code: p.id, kind: 'physical', layer: 'P', name: p.name, sub: physicalKindLabel[p.kind], texts: [['内容', p.description]] });
  }
  // ---- S ----
  for (const s of m.scenes) {
    const sc = m.sceneScope[s.id];
    const d = m.sceneDetails[s.id];
    add({
      id: s.id,
      code: s.id,
      kind: 'scene',
      layer: 'S',
      name: s.name,
      sub: `${roleLabel[s.role]}・スコープ：${sc ? sceneScopeLabel[sc.scope].name : '未定義'}`,
      texts: [
        ...t('エネルギー特性', s.energy),
        ...t('例', s.example),
        ...t('スコープの扱い', sc?.note),
        ...t('起きやすくなる条件', d?.aim),
        ...t('阻害・過剰のとき', d?.risk),
      ],
    });
  }
  // ---- TP（感情の遷移・仮説） ----
  for (const gr of m.transitionGroups) {
    const members = m.transitions.filter((x) => x.group === gr.id);
    add({
      id: gr.code,
      code: gr.code,
      kind: 'transitionGroup',
      layer: 'TP',
      name: gr.name,
      sub: gr.summary,
      texts: [['説明', gr.description], ['遷移', members.map((x) => `${x.id} ${flowText(x, m.loopNodes)}`).join('／')]],
    });
  }
  for (const tp of m.transitions) {
    const gr = m.transitionGroups.find((x) => x.id === tp.group);
    const labels = outcomeLabels(tp);
    const external = tp.relations.filter((r) => r.ref in transitionExternalRefs);
    add({
      id: tp.id,
      code: tp.id,
      kind: 'transition',
      layer: 'TP',
      name: tp.name,
      sub: `${gr ? `${gr.name}：${gr.summary}` : tp.group}${tp.crossPerson ? '・人をまたぐ' : ''}`,
      texts: [
        ['起きていること', tp.what],
        ['道筋', flowText(tp, m.loopNodes)],
        ...t('結果のラベル', labels.length ? `${labels.join('・')}（モデルに節が無い経由点・行き先。新しい節は作っていない）` : ''),
        ...external.map(
          (r) =>
            [`関係（${transitionRelationKindLabel[r.kind]}）`, `${transitionExternalRefs[r.ref as keyof typeof transitionExternalRefs].name}：${r.note}`] as [string, string],
        ),
      ],
    });
  }
  // ---- TT（状態の遷移・仮説） ----
  for (const st of m.stateTransitions) {
    const kind = m.stateTransitionKinds.find((x) => x.id === st.kind);
    const supports = m.transitionHypotheses.filter((h) => h.steps.some((x) => x.tt === st.id));
    add({
      id: st.id,
      code: st.id,
      kind: 'stateTransition',
      layer: 'TT',
      name: st.name,
      sub: kind ? `${kind.name}：${kind.summary}` : st.kind,
      texts: [
        ['環境の側で起きていること', st.what],
        ...t('段の並び', st.stages.length ? stagesText(st.stages) : ''),
        ...(st.variants ?? []).map((v) => [`変種「${v.name}」`, `${stagesText(effectiveStages(st, v.key))}${v.note ? `（${v.note}）` : ''}`] as [string, string]),
        ...t('注記', st.note),
        ...t(
          '崩れると起きる逆流',
          st.backflows.map((x) => `${x.exit}（崩れる：${x.breaks.join('・')}${x.variant ? `／変種「${variantOf(st, x.variant)?.name ?? x.variant}」` : ''}）`).join('／'),
        ),
        ...t('支える感情の遷移', supports.map((h) => `${h.transition}${h.label ? ` ${hypothesisLabel(h)}` : ''}：${hypothesisText(h, m.stateTransitions)}`).join('／')),
      ],
    });
  }
  // ---- CLD ----
  for (const l of m.causalLoops) {
    add({
      id: l.id,
      code: l.id,
      kind: 'loop',
      layer: 'CLD',
      name: l.name,
      sub: l.type === 'R' ? '自己強化（R）' : 'バランス（B）',
      texts: [['内容', l.description], ['経路', l.path.join(' → ')]],
    });
  }
  const isEl = (id: string) => elements.some((e) => e.id === id);
  for (const n of m.loopNodes) {
    if (isEl(n.id)) continue;
    add({ id: n.id, code: n.id, kind: 'loopNode', layer: 'CLD', name: n.label, sub: n.kind === 'output' ? '出力' : '状態量', texts: [] });
  }
  // ---- CTX ----
  for (const a of m.aspects) {
    add({ id: a.id, code: a.id, kind: 'aspect', layer: 'CTX', name: a.name, sub: a.nameEn, texts: [['問い', a.question], ['扱うもの', a.scope], ['欠けると', a.ifMissing]] });
  }
  for (const c of m.contextItems) {
    add({
      id: c.id,
      code: c.id,
      kind: 'contextItem',
      layer: 'CTX',
      name: c.name,
      sub: c.key ? '設計を大きく左右する' : undefined,
      texts: [['取りうる状況', c.variation], ['設計への効き方', c.impact]],
    });
  }
  for (const k of m.t1Chain) {
    add({ id: chainKey(k.id), code: k.id, kind: 'chainStep', layer: 'CTX', name: k.label, sub: 'T1 が成立するまでの連鎖', texts: [['内容', k.detail]] });
  }
  for (const o of m.ctxObjects) {
    add({
      id: o.id,
      code: o.id,
      kind: 'object',
      layer: 'CTX',
      name: o.name,
      sub: `${objectKindLabel[o.kind]}・${zoneLabel[o.zone].name}`,
      texts: [['内容', o.desc], ['考慮すべきこと', o.watch]],
    });
  }
  for (const w of m.workScenes) {
    add({
      id: w.id,
      code: w.id,
      kind: 'workScene',
      layer: 'CTX',
      name: w.name,
      texts: [['内容', w.desc], ...Object.entries(w.notes).map(([k, v]) => [`${k} との関係`, v ?? ''] as [string, string])],
    });
  }
  // ---- OI ----
  for (const o of m.openIssues) {
    add({ id: o.id, code: o.id, kind: 'issue', layer: 'OI', name: o.title, sub: o.status === 'on-hold' ? '保留' : '暫定', texts: [['内容', o.detail]] });
  }

  const byId = new Map(elements.map((e) => [e.id, e]));
  const byCode = new Map<string, string[]>();
  for (const e of elements) byCode.set(e.code, [...(byCode.get(e.code) ?? []), e.id]);

  // ---- 関係 ----
  const relations: Relation[] = [];
  const seen = new Set<string>();
  const rel = (from: string, to: string, kind: RelKind, note?: string) => {
    if (!byId.has(from) || !byId.has(to) || from === to) return;
    const k = `${from}|${to}|${kind}`;
    if (seen.has(k)) return;
    seen.add(k);
    relations.push({ from, to, kind, note });
  };

  // RFLP（traceability.ts の buildTraceGraph のエッジをそのまま使う）
  for (const e of m.traceEdges) rel(e.from, e.to, e.kind);
  for (const u of m.controls) for (const f of u.functions) rel(u.id, f, 'uFunction');

  // 分解
  for (const n of m.decompNodes) {
    const parent = n.id.split('.').slice(0, -1).join('.');
    rel(n.id, parent, 'refine');
    for (const d of n.dependsOn ?? []) rel(n.id, d, 'dependsOn');
    for (const c of n.constraints ?? []) rel(n.id, c, 'leafConstraint');
    for (const f of n.failures ?? []) rel(f, n.id, 'failure');
  }
  for (const s of m.sharedGroups) for (const leaf of s.leaves) rel(leaf, s.id, 'shared');

  // T と S・制約
  for (const ts of m.targetStates) {
    for (const s of ts.scenes) rel(ts.id, s, 'tScene');
    for (const c of ts.guards) rel(ts.id, c, 'guards');
  }
  for (const g of m.guardedSceneLinks) rel(g.state, g.scene, 'guardedScene', g.note);
  for (const l of m.controlSceneLinks) rel(l.control, l.scene, l.strength === 2 ? 'drive2' : 'drive1');
  for (const l of m.stateLinks) rel(l.control, l.state, 'stateLink', `強度 ${l.strength}・${basisLabel[l.basis]}：${l.rationale}`);
  for (const u of m.controls) for (const a of u.failureAffects) rel(u.id, a, 'failAffects', u.failureMode);
  for (const i of m.logicalInterfaces) for (const p of i.simParams) rel(i.id, p, 'ifParam');
  for (const d of m.disturbances) for (const s of d.states) rel(d.id, s, 'disturb', d.mechanism);

  // ループ
  for (const l of m.causalLoops) for (const n of l.path) rel(l.id, n, 'loopMember');
  for (const e of m.loopEdges) rel(e.from, e.to, 'cld', `${e.polarity === '+' ? '＋' : '−'}${e.delayed ? '（遅延あり）' : ''}`);

  // 論点
  for (const o of m.openIssues) for (const r of [...o.relates, ...(o.refs ?? [])]) rel(o.id, r, 'relates', o.title);

  // 感情の遷移（仮説）
  const tpNote = (kind: keyof typeof transitionRelationKindLabel, note: string) => `【${transitionRelationKindLabel[kind]}】${note}`;
  for (const gr of m.transitionGroups) for (const r of gr.relations ?? []) rel(gr.code, r.ref, 'tpRef', tpNote(r.kind, r.note));
  for (const tp of m.transitions) {
    const gr = m.transitionGroups.find((x) => x.id === tp.group);
    if (gr) rel(tp.id, gr.code, 'tpGroup');
    tp.path.forEach((step, i) => {
      const kind = i === 0 ? 'tpFrom' : i === tp.path.length - 1 ? 'tpTo' : 'tpVia';
      const note = step.kind === 'scene' && step.who ? `${step.who}の内側の状態` : step.kind === 'node' && step.label ? `「${step.label}」をこの節に当てた` : undefined;
      for (const id of stepIds(step)) rel(tp.id, id, kind, note);
    });
    for (const sc of tp.release ?? []) rel(tp.id, sc, 'tpRelease');
    for (const sc of tp.keeps ?? []) rel(tp.id, sc, 'tpKeep');
    for (const sc of tp.loses ?? []) rel(tp.id, sc, 'tpLose');
    for (const r of tp.relations) rel(tp.id, r.ref, 'tpRef', tpNote(r.kind, r.note));
  }

  // 状態の遷移（仮説）：同じ相手への関係は、注記をまとめて1本にする
  for (const st of m.stateTransitions) {
    const notes = new Map<string, { to: string; kind: RelKind; notes: string[] }>();
    const put = (to: string, kind: RelKind, note: string) => {
      const k = `${to}|${kind}`;
      const cur = notes.get(k) ?? { to, kind, notes: [] };
      if (!cur.notes.includes(note)) cur.notes.push(note);
      notes.set(k, cur);
    };
    const stageNote = (prefix: string, i: number, any: boolean) => `${prefix}段 ${i + 1}${any ? '（いずれか）' : ''}`;
    st.stages.forEach((sg, i) => sg.leaves.forEach((l) => put(l, 'ttStage', stageNote('', i, sg.mode === 'any'))));
    for (const v of st.variants ?? []) {
      effectiveStages(st, v.key).forEach((sg, i) => {
        if (!v.stages.includes(sg)) return; // 置き換えていない段は、段の並びの側で数える
        sg.leaves.forEach((l) => put(l, 'ttStage', stageNote(`変種「${v.name}」の`, i, sg.mode === 'any')));
      });
    }
    for (const b of st.backflows) {
      const exitName = m.transitions.find((x) => x.id === b.exit)?.name ?? '';
      put(b.exit, 'ttExit', `崩れる：${b.breaks.join('・')}${b.variant ? `（変種「${variantOf(st, b.variant)?.name ?? b.variant}」）` : ''}`);
      for (const x of b.breaks) put(x, 'ttBreaks', `崩れると ${b.exit}（${exitName}）`);
    }
    for (const h of m.transitionHypotheses.filter((x) => x.steps.some((y) => y.tt === st.id))) {
      put(h.transition, 'ttSupports', `${h.label ? `仮説 ${hypothesisLabel(h)}：` : ''}${hypothesisText(h, m.stateTransitions)}`);
    }
    for (const r of notes.values()) rel(st.id, r.to, r.kind, r.notes.join('／'));
  }

  // コンテキスト
  for (const c of m.contextItems) {
    rel(c.id, c.state, 'itemState');
    rel(c.id, c.aspect, 'itemAspect');
    for (const l of c.links) rel(c.id, l, 'itemLink');
    for (const x of c.cross ?? []) rel(c.id, x, 'itemCross');
  }
  for (const [item, refs] of Object.entries(m.itemRefs)) for (const r of refs) rel(item, r, 'itemRef');
  for (const o of m.ctxObjects) {
    for (const v of o.carries) rel(o.id, v, 'carries');
    for (const l of o.logical) rel(o.id, l, 'objLogical');
  }
  for (const w of m.workScenes) {
    for (const s of w.states) rel(w.id, s, 'wState', w.notes[s]);
    const objs = new Set<string>([...w.ring, ...w.flows.flatMap((f) => [f.from, f.to])]);
    for (const o of objs) rel(w.id, o, 'appears');
    const carried = new Map<string, string[]>();
    for (const f of w.flows) for (const v of f.carries) carried.set(v, [...(carried.get(v) ?? []), f.label]);
    for (const [v, labels] of carried) rel(w.id, v, 'wCarries', labels.join('／'));
  }
  for (const k of m.t1Chain) {
    rel(chainKey(k.id), 'T1', 'chainState');
    for (const a of k.aspects) rel(chainKey(k.id), a, 'aspectOf');
  }
  for (const k of m.knownFailures) for (const a of k.aspects) rel(k.id, a, 'aspectOf');

  // 本文での言及（構造の関係が既にあるもの、上流として既に辿れるものは除く）
  const linked = new Set(relations.flatMap((r) => [`${r.from}|${r.to}`, `${r.to}|${r.from}`]));
  const upOf = (id: string) => transitive({ relations }, id, 'up');
  const codeRe = mentionPattern([...byCode.keys()]);
  for (const e of elements) {
    // 感情の遷移・状態の遷移（仮説）は、道筋・段と関係を構造として持つ。本文の言及からは関係を作らない
    if (e.layer === 'TP' || e.layer === 'TT') continue;
    const text = [e.name, ...e.texts.map(([, v]) => v)].join('\n');
    const found = new Set(text.match(codeRe) ?? []);
    if (found.size === 0) continue;
    const ups = upOf(e.id);
    for (const code of found) {
      const target = (byCode.get(code) ?? []).find((id) => byId.get(id)!.code === id) ?? byCode.get(code)?.[0];
      if (!target || target === e.id || linked.has(`${e.id}|${target}`) || ups.has(target)) continue;
      rel(e.id, target, 'mention');
    }
  }

  return { elements, byId, byCode, relations };
}

/** モデルの ID を本文から拾う正規表現（T1-A1-1 の中の T1・A1、T1.2 の中の T1 などは拾わない） */
export function mentionPattern(codes: string[]): RegExp {
  const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  // 記号＋数字の ID だけを対象にする（member・pain などの英単語の ID は本文の語と紛れるため除く）
  const sorted = [...new Set(codes)].filter((c) => /^[A-Za-z]{1,3}-?\d/.test(c)).sort((a, b) => b.length - a.length);
  if (sorted.length === 0) return /(?!)/g;
  return new RegExp(`(?<![A-Za-z0-9_.\\-])(?:${sorted.map(esc).join('|')})(?![A-Za-z0-9_.\\-])`, 'g');
}

/* ------------------------------------------------------------------ */
/* 辿る                                                                  */
/* ------------------------------------------------------------------ */

export type Bucket = 'up' | 'down' | 'side';

export interface Neighbor {
  element: ModelElement;
  relation: Relation;
  /** 選んだ要素が from の側か */
  outgoing: boolean;
  bucket: Bucket;
}

/** ある要素と直接つながる要素。上流（目的の側）・下流（手段・詳細の側）・横に分ける */
export function neighborsOf(g: ModelGraph, id: string): Neighbor[] {
  const out: Neighbor[] = [];
  for (const r of g.relations) {
    if (r.from !== id && r.to !== id) continue;
    const outgoing = r.from === id;
    const other = g.byId.get(outgoing ? r.to : r.from);
    if (!other) continue;
    const dir = relKindInfo[r.kind].dir;
    out.push({ element: other, relation: r, outgoing, bucket: dir === 'side' ? 'side' : outgoing ? 'up' : 'down' });
  }
  return out;
}

/** 層ごとにまとめる（LAYERS の順、層の中は種類の順） */
export function groupByLayer<T extends { element: ModelElement }>(items: T[]): { layer: LayerId; items: T[] }[] {
  return LAYERS.map((l) => ({
    layer: l.id,
    items: items
      .filter((x) => x.element.layer === l.id)
      .sort((a, b) => KIND_ORDER.indexOf(a.element.kind) - KIND_ORDER.indexOf(b.element.kind) || naturalCompare(a.element.code, b.element.code)),
  })).filter((g) => g.items.length > 0);
}

/** 'up' の関係だけを推移的に辿る（dir='up' なら目的の側へ、'down' なら手段・詳細の側へ） */
export function transitive(g: Pick<ModelGraph, 'relations'>, id: string, dir: 'up' | 'down'): Set<string> {
  const result = new Set<string>();
  const stack = [id];
  while (stack.length) {
    const cur = stack.pop()!;
    for (const r of g.relations) {
      if (relKindInfo[r.kind].dir !== 'up') continue;
      const [a, b] = dir === 'up' ? [r.from, r.to] : [r.to, r.from];
      if (a === cur && b !== id && !result.has(b)) {
        result.add(b);
        stack.push(b);
      }
    }
  }
  return result;
}

/** T1.10 が T1.9 の後に来るような自然順 */
export function naturalCompare(a: string, b: string): number {
  return a.localeCompare(b, 'ja', { numeric: true });
}

/** 検索：ID・名前・本文に語を含む要素 */
export function searchElements(g: ModelGraph, query: string): ModelElement[] {
  const q = query.trim().toLowerCase();
  if (!q) return g.elements;
  const words = q.split(/\s+/);
  return g.elements.filter((e) => {
    const hay = `${e.code} ${e.name} ${e.sub ?? ''} ${e.texts.map(([, v]) => v).join(' ')}`.toLowerCase();
    return words.every((w) => hay.includes(w));
  });
}
