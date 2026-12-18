import { buildModelGraph, elementKindLabel, mentionPattern, type ModelElement, type ModelGraph } from './graph';
import type { ModelInput } from './model';
import { statusMarks, type StatusMark } from './status';

/* ------------------------------------------------------------------ */
/* 型                                                                    */
/* ------------------------------------------------------------------ */

/**
 * question: 次に考える問いの候補（つながりの抜け・食い違い）
 * known   : 既知（論点 OI に載っている、またはモデル自身が未決と書いている）
 * intended: 規則には当たるが、モデルに意図が書かれている（意図どおり）
 */
export type Category = 'question' | 'known' | 'intended';

export const categoryLabel: Record<Category, string> = {
  question: '問いの候補',
  known: '既知（論点で管理中）',
  intended: '意図どおり',
};

export interface Reason {
  /** 根拠の要素（画面1で開けるキー） */
  ids: string[];
  text: string;
}

export interface Candidate {
  key: string;
  rule: RuleId;
  category: Category;
  /** 1 が高い */
  priority: 1 | 2 | 3;
  title: string;
  reasons: Reason[];
  /** 関わる論点 OI */
  issues: string[];
}

export type RuleId =
  | 'trace-gap'
  | 'limit-scene'
  | 'assist-scene'
  | 'main-scene'
  | 't-scene'
  | 'constraint-guard'
  | 'leaf-evidence'
  | 'if-realize'
  | 'if-source'
  | 'cld-node'
  | 'cld-matrix'
  | 'req-verification'
  | 'unmodeled'
  | 'ctx-link'
  | 'ctx-key'
  | 'ctx-progress'
  | 'dup-code';

export interface RuleDef {
  id: RuleId;
  name: string;
  /** 何を確かめるか */
  checks: string;
  /** モデルの意図をどう読むか */
  reads: string;
}

export const RULES: RuleDef[] = [
  {
    id: 'trace-gap',
    name: 'RFLP のつながりの抜け',
    checks: '満たす F が無い要求、論理 L に割り当てられていない F、担う操作量 u が無い F、u を保持しない L、どの S も駆動しない u。',
    reads: 'traceability.ts の追跡エッジ（derive・satisfy・perform・hold・realize）と、u の functions。',
  },
  {
    id: 'limit-scene',
    name: '上限管理シーンの上限の置き場所',
    checks: 'スコープが上限管理（limit）の S に、主駆動（◎）や T→S の仮説があるのに、上限管理つきのリンク（guardedSceneLinks）が無いか。',
    reads: 'sceneScope の limit、u×S の強さ（◎/○）、targetStates.scenes、guardedSceneLinks。リンクがあれば意図どおり。',
  },
  {
    id: 'assist-scene',
    name: '補助シーンの駆動',
    checks: '補助（assist）の S に主駆動（◎）が無い、または補助なのに ◎ がある。',
    reads: 'sceneScope の注記に「意図的には設計しない」「偶発」「副産物」「依存しない」とあれば、◎ が無くても意図どおり。◎ がある場合は、注記がその u に触れていれば意図どおり。',
  },
  {
    id: 'main-scene',
    name: '主役シーンの主駆動の本数',
    checks: '主役（main）の S を主駆動（◎）する u が1本以下か。その u の失敗モードが、同じ S に及ぶか。',
    reads: 'sceneScope の main、u×S の ◎、controls.failureAffects。',
  },
  {
    id: 't-scene',
    name: 'T→S の仮説の抜け',
    checks: 'T の本文（なぜ必要か・人の状態・要求文）で言及している S が、T→S のリンク（scenes・guardedSceneLinks）に無いか。T→S の仮説を持たない T。',
    reads: 'targetStates.scenes、guardedSceneLinks、T の本文の S の ID。',
  },
  {
    id: 'constraint-guard',
    name: '葉の制約と T の guards の食い違い',
    checks: '葉に付いた制約が、その T の guards に無いか。T の guards にある制約が、その T のどの葉にも付いていないか。',
    reads: 'decompNodes.constraints（暫定）と targetStates.guards。C1〜C3 は暫定（論点）であることも示す。',
  },
  {
    id: 'leaf-evidence',
    name: '葉の必要性の裏づけ',
    checks: '失敗モードが付いていない葉。T のすべての葉が、分解で書き起こした失敗モード（derived）だけで裏づけられているか。',
    reads: 'decompFailures.origin（prior: 既存モデル由来／derived: 要求文から書き起こし）。既存の阻害要因 D が出典に使われているかも見る。',
  },
  {
    id: 'if-realize',
    name: 'IF を実現する施策',
    checks: 'トレース上、施策 P から実現（realize）されていないインターフェース IF。',
    reads: 'buildTraceGraph の realize（施策の設計パラメータが IF の simParams に含まれると realize になる）。IF の両端の L を両方実現する P を、候補として示す。',
  },
  {
    id: 'if-source',
    name: 'IF の出どころ（given / derived）',
    checks: 'N² 分析で補完した IF（derived）が、失敗モード・阻害要因・コンテキストから参照されているか。',
    reads: 'logicalInterfaces.source と、他の層からの参照。参照があれば意図どおり。',
  },
  {
    id: 'cld-node',
    name: '因果ループの節の入口',
    checks: 'どのループにも入っていない CLD の節。減る経路（−）しか入ってこない節。',
    reads: 'loopEdges・causalLoops。点火（ignition）の S は外から入る前提なのでループ外でも当てない。T の本文や失敗モードの出典との対応も示す。',
  },
  {
    id: 'cld-matrix',
    name: 'u×S の主駆動と CLD の食い違い',
    checks: 'u×S で ◎ の組み合わせが、CLD に正の経路（3段以内）として表れているか。CLD に無い S。',
    reads: 'controlSceneLinks の ◎ と loopEdges の極性。',
  },
  {
    id: 'req-verification',
    name: '検証が保留・暫定の要求',
    checks: '検証が書かれていない要求。status が保留・暫定の要求と、それを扱う論点。',
    reads: 'requirements の status・verification と openIssues.relates。',
  },
  {
    id: 'unmodeled',
    name: '本文に書かれた未決・未モデル化',
    checks: '本文に「未決」「未定」「未設計」「まだ…変数がない」などがある要素が、論点で扱われているか。',
    reads: '各要素の本文。要素・その要求・論点の本文で言及されていれば既知とする。',
  },
  {
    id: 'ctx-link',
    name: 'どこにも効かないコンテキスト項目',
    checks: 'モデル要素へのリンク（links）が無く、失敗モードや他の項目からも参照されていないコンテキスト項目。',
    reads: 'contextItems.links、itemRefs、他の要素からの参照。',
  },
  {
    id: 'ctx-key',
    name: '重要なコンテキスト項目と分解の対応',
    checks: '設計を大きく左右する（key）コンテキスト項目のうち、分解の葉・失敗モードから参照されていないもの。',
    reads: 'contextItems.key と、失敗モードの出典。コンテキストを葉から導き直す論点があれば既知とする。',
  },
  {
    id: 'ctx-progress',
    name: 'コンテキストの着手状況',
    checks: 'コンテキストが未着手の T。',
    reads: 'contextProgress。',
  },
  {
    id: 'dup-code',
    name: 'ID の重複',
    checks: '別の集まりに、同じ ID の要素があるか。',
    reads: '全要素の ID。',
  },
];

/* ------------------------------------------------------------------ */
/* 補助                                                                  */
/* ------------------------------------------------------------------ */

interface Ctx {
  m: ModelInput;
  g: ModelGraph;
  marks: Map<string, StatusMark[]>;
}

const nameOf = (g: ModelGraph, id: string) => g.byId.get(id)?.name ?? id;
const label = (g: ModelGraph, id: string) => `${g.byId.get(id)?.code ?? id}（${nameOf(g, id)}）`;
const uniq = <T,>(xs: T[]) => [...new Set(xs)];
/** 末尾の句点を1つにそろえる */
const sent = (x: string) => x.replace(/。+$/, '') + '。';

/** その ID を本文のどの見出しで言及しているか、と一文 */
function mentionIn(e: ModelElement, code: string): { field: string; sentence: string } | null {
  const re = mentionPattern([code]);
  for (const [field, text] of [['名前', e.name] as [string, string], ...e.texts]) {
    re.lastIndex = 0;
    const mm = re.exec(text);
    if (!mm) continue;
    const start = text.lastIndexOf('。', mm.index) + 1;
    const end = text.indexOf('。', mm.index);
    return { field, sentence: text.slice(start, end === -1 ? undefined : end + 1).trim() };
  }
  return null;
}

/** 葉（失敗モードが対応する葉） */
const leavesOfFailure = (m: ModelInput, failureId: string) => m.decompNodes.filter((n) => n.failures?.includes(failureId)).map((n) => n.id);

/** ある要素群に関わる論点 */
const issuesFor = (m: ModelInput, ids: string[]) => m.openIssues.filter((o) => o.relates.some((r) => ids.includes(r))).map((o) => o.id);

/* ------------------------------------------------------------------ */
/* 規則                                                                  */
/* ------------------------------------------------------------------ */

function traceGap({ m }: Ctx): Candidate[] {
  const out: Candidate[] = [];
  const edges = m.traceEdges;
  const q = (key: string, title: string, reasons: Reason[]) =>
    out.push({ key: `trace-gap:${key}`, rule: 'trace-gap', category: 'question', priority: 1, title, reasons, issues: [] });
  for (const r of m.requirements) {
    if (r.kind === 'objective') continue;
    if (!edges.some((e) => e.kind === 'satisfy' && e.to === r.id)) q(r.id, `${r.id}（${r.name}）を満たす機能 F が無い`, [{ ids: [r.id], text: 'satisfy のエッジが無い' }]);
  }
  for (const f of m.functions) {
    if (!edges.some((e) => e.kind === 'perform' && e.to === f.id)) q(`${f.id}-L`, `${f.id}（${f.name}）が論理サブシステム L に割り当てられていない`, [{ ids: [f.id], text: 'perform（allocate）のエッジが無い' }]);
    if (!m.controls.some((u) => u.functions.includes(f.id))) q(`${f.id}-u`, `${f.id}（${f.name}）を担う操作量 u が無い`, [{ ids: [f.id], text: 'どの u の functions にも無い' }]);
  }
  for (const l of m.logicalSubsystems) {
    if (!edges.some((e) => e.kind === 'hold' && e.to === l.id)) q(`${l.id}-u`, `${l.id}（${l.name}）が保持する操作量 u が無い`, [{ ids: [l.id], text: 'hold のエッジが無い' }]);
  }
  for (const u of m.controls) {
    if (!m.controlSceneLinks.some((k) => k.control === u.id)) q(`${u.id}-S`, `${u.id}（${u.name}）が駆動する S が無い`, [{ ids: [u.id], text: 'u×S のリンクが無い' }]);
  }
  return out;
}

function limitScene({ m, g, marks }: Ctx): Candidate[] {
  const out: Candidate[] = [];
  const allGuarded = m.guardedSceneLinks.map((x) => `${x.state}→${x.scene}`);
  for (const s of m.scenes) {
    const sc = m.sceneScope[s.id];
    if (sc?.scope !== 'limit') continue;
    const mains = m.controlSceneLinks.filter((l) => l.scene === s.id && l.strength === 2).map((l) => l.control);
    const cores = m.targetStates.filter((t) => t.scenes.includes(s.id));
    const guards = m.guardedSceneLinks.filter((x) => x.scene === s.id);
    const reasons: Reason[] = [{ ids: [s.id], text: `スコープは上限管理（limit）：${sc.note}` }];
    if (mains.length) reasons.push({ ids: [...mains, s.id], text: `${mains.join('・')} が ${s.id} を主駆動（◎）している` });

    if (guards.length) {
      for (const gl of guards) reasons.push({ ids: [gl.state, s.id], text: `上限管理つきのリンク ${gl.state}→${s.id}：${gl.note}` });
      if (cores.length) {
        reasons.push({ ids: cores.map((t) => t.id), text: `${cores.map((t) => t.id).join('・')} が、積極的に働きかける S（T→S）にも ${s.id} を入れている` });
        out.push({ key: `limit-scene:${s.id}:core`, rule: 'limit-scene', category: 'question', priority: 1, title: `${label(g, s.id)} を、上限管理と積極的な働きかけの両方で扱っている。どちらにするか`, reasons, issues: [] });
      } else {
        out.push({
          key: `limit-scene:${s.id}`,
          rule: 'limit-scene',
          category: 'intended',
          priority: 3,
          title: `${label(g, s.id)}：主駆動はあるが、上限管理のリンク（${guards.map((x) => `${x.state}→${s.id}`).join('・')}）がある`,
          reasons,
          issues: [],
        });
      }
      continue;
    }
    if (mains.length === 0 && cores.length === 0) continue;

    for (const t of cores) {
      reasons.push({ ids: [t.id, s.id], text: `${t.id}（${t.name}）が、働きかける S（T→S の仮説）に ${s.id} を入れている。上限管理つきのリンクではない` });
    }
    reasons.push({
      ids: uniq(m.guardedSceneLinks.flatMap((x) => [x.state, x.scene])),
      text: allGuarded.length ? `上限管理つきのリンク（guardedSceneLinks）は ${allGuarded.join('・')} にしかない` : '上限管理つきのリンク（guardedSceneLinks）が1つも無い',
    });
    // 手がかり：本文で、この S に触れている要素
    const hints = g.relations.filter((r) => r.to === s.id && r.kind === 'mention').map((r) => g.byId.get(r.from)!);
    for (const h of hints) {
      const where = mentionIn(h, s.id);
      const leaves = h.kind === 'failure' ? leavesOfFailure(m, h.id) : [];
      const open = (marks.get(h.id) ?? []).filter((x) => x.via === 'text' && x.kind === 'open');
      reasons.push({
        ids: [h.id, ...leaves],
        text: `手がかり：${h.code} の「${where?.field ?? '本文'}」が ${s.id} に触れている（${where?.sentence ?? ''}）${leaves.length ? ` → 葉 ${leaves.join('・')}` : ''}${open.length ? `。同じ ${h.code} の「${open[0].source}」には「${open[0].snippet}」とある` : ''}`,
      });
    }
    out.push({ key: `limit-scene:${s.id}`, rule: 'limit-scene', category: 'question', priority: 1, title: `${label(g, s.id)} の上限を、どこで管理するか`, reasons, issues: [] });
  }
  return out;
}

const NOT_RELIED = /意図的には設計しない|偶発|副産物|依存しない|依存はしない/;

function assistScene({ m, g }: Ctx): Candidate[] {
  const out: Candidate[] = [];
  for (const s of m.scenes) {
    const sc = m.sceneScope[s.id];
    if (sc?.scope !== 'assist') continue;
    const mains = m.controlSceneLinks.filter((l) => l.scene === s.id && l.strength === 2).map((l) => l.control);
    const subs = m.controlSceneLinks.filter((l) => l.scene === s.id && l.strength === 1).map((l) => l.control);
    const reasons: Reason[] = [{ ids: [s.id], text: `スコープは補助（assist）：${sc.note}` }];
    if (subs.length) reasons.push({ ids: [...subs, s.id], text: `補助（○）で駆動する u：${subs.join('・')}` });
    if (mains.length === 0) {
      const intent = NOT_RELIED.exec(sc.note);
      out.push({
        key: `assist-scene:${s.id}`,
        rule: 'assist-scene',
        category: intent ? 'intended' : 'question',
        priority: 3,
        title: intent
          ? `${label(g, s.id)}：主駆動（◎）は無いが、注記に「${intent[0]}」とあり、補助として意図どおり`
          : `${label(g, s.id)} は補助で主駆動（◎）も無い。依存しない理由を書くか`,
        reasons,
        issues: [],
      });
    } else {
      reasons.push({ ids: [...mains, s.id], text: `主駆動（◎）する u：${mains.join('・')}` });
      const explained = mains.every((u) => sc.note.includes(u));
      out.push({
        key: `assist-scene:${s.id}`,
        rule: 'assist-scene',
        category: explained ? 'intended' : 'question',
        priority: 3,
        title: explained
          ? `${label(g, s.id)}：補助だが ${mains.join('・')} の主駆動（◎）がある。注記に ${mains.join('・')} の副産物として育てるとあり、意図どおり`
          : `${label(g, s.id)} は補助なのに主駆動（◎）がある。主役として扱うか`,
        reasons,
        issues: [],
      });
    }
  }
  return out;
}

function mainScene({ m, g }: Ctx): Candidate[] {
  const out: Candidate[] = [];
  for (const s of m.scenes) {
    const sc = m.sceneScope[s.id];
    if (sc?.scope !== 'main') continue;
    const mains = m.controlSceneLinks.filter((l) => l.scene === s.id && l.strength === 2).map((l) => l.control);
    if (mains.length > 1) continue;
    const subs = m.controlSceneLinks.filter((l) => l.scene === s.id && l.strength === 1).map((l) => l.control);
    const affected = m.controls.filter((u) => u.failureAffects.includes(s.id));
    const reasons: Reason[] = [
      { ids: [s.id], text: `スコープは主役（main）：${sc.note}` },
      mains.length
        ? { ids: [mains[0], s.id], text: `主駆動（◎）は ${mains[0]} の1本だけ` }
        : { ids: [s.id], text: '主駆動（◎）する u が無い' },
    ];
    if (subs.length) reasons.push({ ids: [...subs, s.id], text: `補助（○）：${subs.join('・')}` });
    if (affected.length) {
      reasons.push({ ids: [...affected.map((u) => u.id), s.id], text: `失敗モードの影響先に ${s.id} を挙げている u：${affected.map((u) => `${u.id}（${u.failureMode}）`).join('／')}` });
    }
    const self = affected.find((u) => mains.includes(u.id));
    out.push({
      key: `main-scene:${s.id}`,
      rule: 'main-scene',
      category: 'question',
      priority: 2,
      title: mains.length
        ? `${label(g, s.id)} の主駆動が ${mains[0]} の1本だけ。${self ? `${mains[0]} 自身が失敗モードに入ったとき、` : `${mains[0]} が届かないとき、`}${s.id} が起きる条件を何が支えるか`
        : `${label(g, s.id)} は主役なのに主駆動（◎）する u が無い`,
      reasons,
      issues: [],
    });
  }
  return out;
}

function tScene({ m, g }: Ctx): Candidate[] {
  const out: Candidate[] = [];
  const sceneCodes = m.scenes.map((s) => s.id);
  const re = mentionPattern(sceneCodes);
  for (const t of m.targetStates) {
    const linked = new Set<string>([...t.scenes, ...m.guardedSceneLinks.filter((x) => x.state === t.id).map((x) => x.scene)]);
    const texts: [string, string][] = [
      ['なぜ必要か', t.why],
      ['人の状態', t.definition],
      ['要求文', t.statement],
    ];
    const mentioned = new Map<string, string>();
    for (const [field, text] of texts) {
      for (const code of text.match(re) ?? []) {
        if (linked.has(code) || mentioned.has(code)) continue;
        const idx = text.indexOf(code);
        const sentence = text.slice(text.lastIndexOf('。', idx) + 1, text.indexOf('。', idx) + 1 || undefined).trim();
        mentioned.set(code, `「${field}」：${sentence}`);
      }
    }
    if (mentioned.size > 0) {
      const ids = [...mentioned.keys()];
      const reasons: Reason[] = [...new Set(mentioned.values())].map((v) => ({ ids: [t.id, ...ids], text: `${t.id} の本文で ${ids.join('・')} に言及している。${v}` }));
      reasons.push({
        ids: [t.id],
        text: linked.size ? `T→S のリンク：${[...linked].join('・')}` : 'T→S のリンク（scenes・guardedSceneLinks）は空。S を直接起こさない環境の状態として扱っている',
      });
      for (const s of ids) {
        const sc = m.sceneScope[s as keyof typeof m.sceneScope];
        if (sc?.scope === 'limit' && !m.guardedSceneLinks.some((x) => x.scene === s)) {
          reasons.push({ ids: [s], text: `${s} は上限管理（limit）だが、上限管理つきのリンクがどの T にも無い` });
        }
      }
      out.push({
        key: `t-scene:${t.id}`,
        rule: 't-scene',
        category: 'question',
        priority: 1,
        title: `${label(g, t.id)} の本文にある ${ids.join('・')} を、T→S のリンク（上限管理つきを含む）として置くか`,
        reasons,
        issues: [],
      });
    } else if (linked.size === 0) {
      out.push({
        key: `t-scene:${t.id}`,
        rule: 't-scene',
        category: 'question',
        priority: 3,
        title: `${label(g, t.id)} が効いたことを、妥当性確認（right system）で何によって確かめるか`,
        reasons: [
          { ids: [t.id], text: 'T→S のリンク（scenes・guardedSceneLinks）が空。S を直接起こさない環境の状態として扱っている' },
          { ids: [t.id, 'R0'], text: 'T を整えれば S が起き R0 が満たされる、は仮説で、S と R0 で確かめる設計（scope.ts）。S を持たない T は R0 でしか確かめられない' },
        ],
        issues: [],
      });
    }
  }
  return out;
}

function constraintGuard({ m, g }: Ctx): Candidate[] {
  const out: Candidate[] = [];
  for (const t of m.targetStates) {
    const leaves = m.decompNodes.filter((n) => n.level === 3 && n.id.split('.')[0] === t.id);
    const reasons: Reason[] = [];
    for (const n of leaves) {
      for (const c of n.constraints ?? []) {
        if (!t.guards.includes(c as never)) reasons.push({ ids: [n.id, c, t.id], text: `葉 ${n.id}（${n.name}）に ${c} が付いているが、${t.id} の guards（${t.guards.join('・') || 'なし'}）に ${c} が無い` });
      }
    }
    for (const c of t.guards) {
      if (!leaves.some((n) => n.constraints?.includes(c as never))) reasons.push({ ids: [t.id, c], text: `${t.id} は ${c} を守る（guards）が、${t.id} のどの葉にも ${c} が付いていない` });
    }
    if (reasons.length === 0) continue;
    const cs = uniq(reasons.flatMap((r) => r.ids.filter((id) => /^C\d$/.test(id))));
    out.push({
      key: `constraint-guard:${t.id}`,
      rule: 'constraint-guard',
      category: 'question',
      priority: 2,
      title: `${label(g, t.id)} の葉の制約と、${t.id} が守る制約（guards）が食い違う`,
      reasons,
      issues: issuesFor(m, cs),
    });
  }
  return out;
}

function leafEvidence({ m, g }: Ctx): Candidate[] {
  const out: Candidate[] = [];
  for (const t of m.targetStates) {
    const leaves = m.decompNodes.filter((n) => n.level === 3 && n.id.split('.')[0] === t.id);
    for (const n of leaves.filter((x) => (x.failures?.length ?? 0) === 0)) {
      out.push({
        key: `leaf-evidence:${n.id}`,
        rule: 'leaf-evidence',
        category: 'question',
        priority: 2,
        title: `葉 ${n.id}（${n.name}）に失敗モードが付いていない。必要性を何で示すか`,
        reasons: [{ ids: [n.id], text: 'failures が空' }],
        issues: [],
      });
    }
    if (leaves.length === 0) continue;
    const fids = uniq(leaves.flatMap((n) => n.failures ?? []));
    const fs = fids.map((id) => m.decompFailures.find((f) => f.id === id)).filter((f) => f !== undefined);
    if (fs.length === 0 || !fs.every((f) => f.origin === 'derived')) continue;
    const groups = m.decompNodes.filter((n) => n.level === 2 && n.id.split('.')[0] === t.id).map((n) => n.id);
    const reasons: Reason[] = [
      { ids: [t.id, ...groups], text: `${t.id} の葉 ${leaves.length} 件の失敗モード（${fs[0].id}〜${fs[fs.length - 1].id}）は、すべて分解で書き起こしたもの（derived）。既存モデルの失敗モード（prior）との対応が無い` },
    ];
    const cited = new Set(fs.flatMap((f) => f.source.match(mentionPattern(m.disturbances.map((d) => d.id))) ?? []));
    const ds = m.disturbances.filter((d) => d.states.includes(t.id) && !cited.has(d.id));
    if (ds.length) {
      reasons.push({ ids: ds.map((d) => d.id), text: `${t.id} を損なう阻害要因 ${ds.map((d) => `${d.id}（${d.label}）`).join('・')} があるが、葉の失敗モードの出典になっていない` });
    }
    out.push({
      key: `leaf-evidence:${t.id}`,
      rule: 'leaf-evidence',
      category: 'question',
      priority: 3,
      title: `${label(g, t.id)} の葉の必要性を、要求文のほかに何で裏づけるか`,
      reasons,
      issues: [],
    });
  }
  return out;
}

function ifRealize({ m, g }: Ctx): Candidate[] {
  const out: Candidate[] = [];
  const controlIds = new Set(m.controls.map((u) => u.id as string));
  for (const i of m.logicalInterfaces) {
    if (m.traceEdges.some((e) => e.kind === 'realize' && e.to === i.id)) continue;
    const reasons: Reason[] = [{ ids: [i.id], text: `トレース上、${i.id} を実現（realize）する施策 P が無い` }];
    if (i.simParams.every((p) => controlIds.has(p as string))) {
      reasons.push({ ids: [i.id, ...i.simParams.map(String)], text: `simParams が操作量（${i.simParams.join('・')}）だけで、施策の設計パラメータと結びつかない` });
    }
    if (i.source === 'derived') reasons.push({ ids: [i.id], text: 'N² 分析で補完した組み合わせ（derived）' });
    const both = m.physicalElements.filter((p) => i.pair.every((l) => p.realizes.includes(l)));
    if (both.length) reasons.push({ ids: both.map((p) => p.id), text: `${i.pair.join('・')} の両方を実現する施策：${both.map((p) => `${p.id}（${p.name}）`).join('・')}` });
    else reasons.push({ ids: [...i.pair], text: `${i.pair.join('・')} の両方を実現する施策は無い` });
    out.push({
      key: `if-realize:${i.id}`,
      rule: 'if-realize',
      category: 'question',
      priority: 2,
      title: `${i.id}（${nameOf(g, i.id)}）の設計解を、どの施策が実現するか`,
      reasons: [...reasons, { ids: [i.id], text: `設計解：${i.design}` }],
      issues: [],
    });
  }
  return out;
}

function ifSource({ m, g }: Ctx): Candidate[] {
  const out: Candidate[] = [];
  for (const i of m.logicalInterfaces.filter((x) => x.source === 'derived')) {
    const citers = uniq(
      g.relations.filter((r) => r.to === i.id && ['mention', 'carries', 'wCarries', 'itemLink'].includes(r.kind)).map((r) => r.from),
    );
    out.push({
      key: `if-source:${i.id}`,
      rule: 'if-source',
      category: citers.length ? 'intended' : 'question',
      priority: 3,
      title: citers.length
        ? `${i.id}（${nameOf(g, i.id)}）は N² 分析で補完した IF（derived）だが、他の層から参照されている`
        : `${i.id}（${nameOf(g, i.id)}）は N² 分析で補完した IF（derived）で、他の層から参照されていない。失敗モードを何で裏づけるか`,
      reasons: [
        { ids: [i.id], text: `出どころ：derived。失敗モード：${i.failureMode}` },
        ...(citers.length ? [{ ids: citers, text: `参照している要素：${citers.map((c) => `${g.byId.get(c)!.code}（${elementKindLabel[g.byId.get(c)!.kind]}）`).join('・')}` }] : []),
      ],
      issues: [],
    });
  }
  return out;
}

function cldNode({ m, g }: Ctx): Candidate[] {
  const out: Candidate[] = [];
  const isControl = (id: string) => m.controls.some((u) => u.id === id);
  for (const n of m.loopNodes) {
    const scene = m.scenes.find((s) => s.id === n.id);
    if (n.kind === 'control' || n.kind === 'output') continue;
    if (scene && scene.role === 'ignition') continue;
    const loops = m.causalLoops.filter((l) => l.path.includes(n.id));
    const ins = m.loopEdges.filter((e) => e.to === n.id);
    const outs = m.loopEdges.filter((e) => e.from === n.id);
    const pol = (p: string) => (p === '+' ? '＋' : '−');

    if (loops.length === 0) {
      const reasons: Reason[] = [
        { ids: [n.id], text: 'どの因果ループ（R・B）の経路にも入っていない' },
        { ids: [...ins.map((e) => e.from), n.id], text: `入口：${ins.map((e) => `${e.from}（${pol(e.polarity)}）`).join('・') || 'なし'}／出口：${outs.map((e) => `${e.to}（${pol(e.polarity)}）`).join('・') || 'なし'}` },
      ];
      if (!ins.some((e) => isControl(e.from))) reasons.push({ ids: [n.id], text: 'u からの入力が無い' });
      for (const e of ins) {
        const sc = m.sceneScope[e.from as keyof typeof m.sceneScope];
        if (sc?.scope === 'limit') reasons.push({ ids: [e.from], text: `入口の ${e.from} は上限管理（limit）：${sc.note}` });
      }
      const word = n.label.replace(/ストック$/, '');
      for (const t of m.targetStates) {
        const hit = [t.statement, t.definition, t.why].find((x) => x.includes(word));
        if (hit) reasons.push({ ids: [t.id], text: `${t.id}（${t.name}）の本文に「${word}」がある` });
      }
      out.push({ key: `cld-node:${n.id}:loop`, rule: 'cld-node', category: 'question', priority: 2, title: `「${n.label}」（CLD の節）が、どのループにも入っていない。ループとしてどう表すか`, reasons, issues: [] });
    }

    if (ins.length > 0 && ins.every((e) => e.polarity === '-')) {
      const reasons: Reason[] = [{ ids: [...ins.map((e) => e.from), n.id], text: `入口は ${ins.map((e) => `${e.from}→${n.id}（−）`).join('・')} だけで、増える経路が無い` }];
      for (const l of loops) reasons.push({ ids: [l.id], text: `${l.id}（${l.name}）：${l.description}` });
      // 失敗モード・コンテキストで、このループに触れているもの
      for (const r of g.relations.filter((x) => loops.some((l) => l.id === x.to) && (x.kind === 'mention' || x.kind === 'itemLink'))) {
        const e = g.byId.get(r.from)!;
        const leaves = e.kind === 'failure' ? leavesOfFailure(m, e.id) : [];
        reasons.push({
          ids: [e.id, ...leaves],
          text: `手がかり：${e.code}（${e.name}）が ${r.to} に触れている${leaves.length ? ` → 葉 ${leaves.map((x) => `${x}（${nameOf(g, x)}）`).join('・')}` : ''}`,
        });
      }
      out.push({ key: `cld-node:${n.id}:inflow`, rule: 'cld-node', category: 'question', priority: 2, title: `「${n.label}」（CLD の節）に、減る経路しか無い。補充の入口をどう表すか`, reasons, issues: [] });
    }
  }
  return out;
}

/** CLD 上の u→S の最短経路（極性つき） */
function cldPath(m: ModelInput, from: string, to: string, maxLen: number): { path: string[]; sign: 1 | -1 }[] {
  const found: { path: string[]; sign: 1 | -1 }[] = [];
  const walk = (cur: string, path: string[], sign: 1 | -1) => {
    if (path.length - 1 > maxLen) return;
    if (cur === to && path.length > 1) {
      found.push({ path, sign });
      return;
    }
    for (const e of m.loopEdges.filter((x) => x.from === cur)) {
      if (path.includes(e.to)) continue;
      walk(e.to, [...path, e.to], (e.polarity === '+' ? sign : -sign) as 1 | -1);
    }
  };
  walk(from, [from], 1);
  return found.sort((a, b) => a.path.length - b.path.length);
}

function cldMatrix({ m, g }: Ctx): Candidate[] {
  const out: Candidate[] = [];
  const inCld = new Set(m.loopNodes.map((n) => n.id));
  const nodeLabel = (id: string) => m.loopNodes.find((n) => n.id === id)?.label ?? id;
  const mains = m.controlSceneLinks.filter((l) => l.strength === 2);
  for (const s of m.scenes) {
    const ls = mains.filter((l) => l.scene === s.id);
    if (ls.length === 0 || inCld.has(s.id)) continue;
    const sc = m.sceneScope[s.id];
    const limitsInCld = m.scenes.filter((x) => m.sceneScope[x.id]?.scope === 'limit' && inCld.has(x.id)).map((x) => x.id);
    const reasons: Reason[] = [{ ids: [...ls.map((l) => l.control), s.id], text: `u×S で ${ls.map((l) => l.control).join('・')} が ${s.id} を主駆動（◎）している` }];
    if (sc?.scope === 'limit') {
      reasons.push({ ids: [s.id], text: `上限管理（limit）：${sent(sc.note)}過剰時の逆効果が、ループに表れていない` });
      if (limitsInCld.length) reasons.push({ ids: limitsInCld, text: `上限管理の S のうち CLD にあるのは ${limitsInCld.join('・')}` });
    }
    out.push({ key: `cld-matrix:${s.id}`, rule: 'cld-matrix', category: 'question', priority: 3, title: `${label(g, s.id)} が因果ループ図（CLD）に無い`, reasons, issues: [] });
  }
  for (const l of mains) {
    if (!inCld.has(l.scene) || !inCld.has(l.control)) continue;
    const paths = cldPath(m, l.control, l.scene, 5);
    if (paths.some((p) => p.sign === 1 && p.path.length - 1 <= 3)) continue;
    const best = paths.find((p) => p.sign === 1) ?? paths[0];
    out.push({
      key: `cld-matrix:${l.control}-${l.scene}`,
      rule: 'cld-matrix',
      category: 'question',
      priority: 3,
      title: `${l.control}→${l.scene}（◎ 主駆動）が、CLD では正の経路としてつながっていない`,
      reasons: [
        { ids: [l.control, l.scene], text: `u×S で ${l.control} が ${l.scene} を主駆動（◎）` },
        best
          ? {
              ids: best.path,
              text: `CLD で最短の経路：${best.path.map(nodeLabel).join(' → ')}（${best.path.length - 1} 段・${best.sign === 1 ? '正' : '負'}）${paths.some((p) => p.sign === 1) ? '' : '。正の経路は無い'}`,
            }
          : { ids: [l.control, l.scene], text: 'CLD に経路が無い' },
      ],
      issues: [],
    });
  }
  return out;
}

function reqVerification({ m, g }: Ctx): Candidate[] {
  const out: Candidate[] = [];
  for (const r of m.requirements) {
    if (!r.verification.trim()) {
      out.push({ key: `req-verification:${r.id}:empty`, rule: 'req-verification', category: 'question', priority: 1, title: `${label(g, r.id)} に検証が書かれていない`, reasons: [{ ids: [r.id], text: 'verification が空' }], issues: [] });
    }
  }
  const withStatus = m.requirements.filter((r) => r.status);
  for (const o of m.openIssues) {
    const rs = withStatus.filter((r) => o.relates.includes(r.id));
    if (rs.length === 0) continue;
    out.push({
      key: `req-verification:${o.id}`,
      rule: 'req-verification',
      category: 'known',
      priority: 2,
      title: `${o.title}（${o.id}）`,
      reasons: rs.map((r) => ({ ids: [r.id], text: `${r.id} は${r.status === 'on-hold' ? '保留' : '暫定'}：${r.statusNote ?? r.verification}` })),
      issues: [o.id],
    });
  }
  for (const r of withStatus.filter((x) => !m.openIssues.some((o) => o.relates.includes(x.id)))) {
    out.push({ key: `req-verification:${r.id}:noissue`, rule: 'req-verification', category: 'question', priority: 1, title: `${label(g, r.id)} は保留・暫定だが、論点に載っていない`, reasons: [{ ids: [r.id], text: r.statusNote ?? '' }], issues: [] });
  }
  return out;
}

function unmodeled({ m, g, marks }: Ctx): Candidate[] {
  const known: Reason[] = [];
  const knownIssues = new Set<string>();
  const out: Candidate[] = [];
  for (const e of g.elements) {
    const opens = (marks.get(e.id) ?? []).filter((x) => x.via === 'text' && x.kind === 'open');
    if (opens.length === 0) continue;
    // 論点の本文が要素に言及 → 論点の関連要素 → （要求以外は）直接つながる要求に言及している論点、の順に探す
    const mentions = (o: (typeof m.openIssues)[number], code: string) => mentionPattern([code]).test(`${o.title}\n${o.detail}`);
    const rel = m.openIssues.filter((o) => o.relates.some((r) => r === e.id));
    const men = m.openIssues.filter((o) => mentions(o, e.code));
    const both = rel.filter((o) => men.includes(o));
    let covering = both.length ? both : rel.length ? rel : men;
    if (covering.length === 0 && e.layer !== 'R') {
      const reqs = g.relations.filter((r) => r.from === e.id && r.kind !== 'mention' && g.byId.get(r.to)?.layer === 'R').map((r) => r.to);
      covering = m.openIssues.filter((o) => reqs.some((r) => o.relates.includes(r as never) && mentions(o, r)));
    }
    const seenSnippets = new Set<string>();
    for (const mk of opens) {
      if (seenSnippets.has(mk.snippet)) continue;
      seenSnippets.add(mk.snippet);
      const reason = { ids: [e.id, ...covering.map((o) => o.id)], text: `${e.code}（${e.name}）の「${mk.source}」：${mk.snippet}` };
      if (covering.length) {
        known.push(reason);
        covering.forEach((o) => knownIssues.add(o.id));
      } else {
        out.push({ key: `unmodeled:${e.id}:${mk.source}`, rule: 'unmodeled', category: 'question', priority: 2, title: `${label(g, e.id)} に未決・未モデル化の記述があるが、論点に載っていない`, reasons: [reason], issues: [] });
      }
    }
  }
  if (known.length) {
    out.push({ key: 'unmodeled:known', rule: 'unmodeled', category: 'known', priority: 2, title: '本文に書かれた未決・未モデル化（論点で扱っている）', reasons: known, issues: [...knownIssues] });
  }
  return out;
}

/** コンテキストを扱う論点（関連要素か題名から） */
const contextIssues = (m: ModelInput) => m.openIssues.filter((o) => /コンテキスト/.test(o.title)).map((o) => o.id);

function ctxLink({ m, g }: Ctx): Candidate[] {
  const out: Candidate[] = [];
  for (const c of m.contextItems) {
    if (c.links.length > 0) continue;
    const incoming = g.relations.filter((r) => r.to === c.id && r.kind !== 'itemRef');
    if (incoming.length > 0) continue;
    const refs = m.itemRefs[c.id] ?? [];
    out.push({
      key: `ctx-link:${c.id}`,
      rule: 'ctx-link',
      category: 'question',
      priority: 3,
      title: `${c.id}（${c.name}）が、設計のどこに効くかがモデル上でつながっていない`,
      reasons: [
        { ids: [c.id], text: `links が空で、失敗モードや他の項目からも参照されていない。設計への効き方：${c.impact}` },
        refs.length
          ? { ids: [c.id, ...refs], text: `対応するオブジェクト・場面：${refs.join('・')}` }
          : { ids: [c.id], text: 'オブジェクト・場面との対応も空（変化・制約としての条件）' },
      ],
      issues: contextIssues(m),
    });
  }
  return out;
}

function ctxKey({ m, g }: Ctx): Candidate[] {
  const keys = m.contextItems.filter((c) => c.key);
  const uncited = keys.filter((c) => !g.relations.some((r) => r.to === c.id && (g.byId.get(r.from)?.layer === 'FM' || g.byId.get(r.from)?.layer === 'D')));
  if (uncited.length === 0) return [];
  const issues = contextIssues(m);
  return [
    {
      key: 'ctx-key',
      rule: 'ctx-key',
      category: issues.length ? 'known' : 'question',
      priority: 3,
      title: `設計を大きく左右する（key）コンテキスト項目 ${keys.length} 件のうち ${uncited.length} 件が、分解の葉・失敗モードから参照されていない`,
      reasons: uncited.map((c) => ({ ids: [c.id], text: `${c.id}（${c.name}）` })),
      issues,
    },
  ];
}

function ctxProgress({ m }: Ctx): Candidate[] {
  const todo = Object.entries(m.contextProgress)
    .filter(([, v]) => v === 'todo')
    .map(([k]) => k);
  if (todo.length === 0) return [];
  const issues = contextIssues(m);
  return [
    {
      key: 'ctx-progress',
      rule: 'ctx-progress',
      category: issues.length ? 'known' : 'question',
      priority: 3,
      title: `${todo.join('・')} のコンテキストが未着手`,
      reasons: [
        { ids: todo, text: `contextProgress が todo。コンテキスト項目があるのは ${uniq(m.contextItems.map((c) => c.state)).join('・')} だけ` },
        ...issues.map((id) => ({ ids: [id], text: `${id}：${m.openIssues.find((o) => o.id === id)!.title}` })),
      ],
      issues,
    },
  ];
}

function dupCode({ g }: Ctx): Candidate[] {
  const groups = new Map<string, string[][]>();
  for (const [code, ids] of g.byCode) {
    if (ids.length < 2) continue;
    const kinds = ids.map((id) => elementKindLabel[g.byId.get(id)!.kind]).join(' と ');
    groups.set(kinds, [...(groups.get(kinds) ?? []), [code, ...ids]]);
  }
  return [...groups].map(([kinds, list]) => ({
    key: `dup-code:${kinds}`,
    rule: 'dup-code' as const,
    category: 'question' as const,
    priority: 2 as const,
    title: `ID ${list.map((x) => x[0]).join('・')} が、${kinds}で重複している`,
    reasons: list.map(([code, ...ids]) => ({ ids, text: `${code}：${ids.map((id) => `${nameOf(g, id)}（${elementKindLabel[g.byId.get(id)!.kind]}）`).join('／')}` })),
    issues: [],
  }));
}

const RUNNERS: Record<RuleId, (c: Ctx) => Candidate[]> = {
  'trace-gap': traceGap,
  'limit-scene': limitScene,
  'assist-scene': assistScene,
  'main-scene': mainScene,
  't-scene': tScene,
  'constraint-guard': constraintGuard,
  'leaf-evidence': leafEvidence,
  'if-realize': ifRealize,
  'if-source': ifSource,
  'cld-node': cldNode,
  'cld-matrix': cldMatrix,
  'req-verification': reqVerification,
  unmodeled,
  'ctx-link': ctxLink,
  'ctx-key': ctxKey,
  'ctx-progress': ctxProgress,
  'dup-code': dupCode,
};

const CATEGORY_ORDER: Category[] = ['question', 'known', 'intended'];

/** すべての規則を当てて、候補を返す（問い → 既知 → 意図どおり、優先度の順） */
export function findCandidates(m: ModelInput, g: ModelGraph = buildModelGraph(m), marks = statusMarks(m, g)): Candidate[] {
  const ctx: Ctx = { m, g, marks };
  const all = RULES.flatMap((r) => RUNNERS[r.id](ctx));
  const ruleIdx = (id: RuleId) => RULES.findIndex((r) => r.id === id);
  return all.sort(
    (a, b) => CATEGORY_ORDER.indexOf(a.category) - CATEGORY_ORDER.indexOf(b.category) || a.priority - b.priority || ruleIdx(a.rule) - ruleIdx(b.rule),
  );
}

