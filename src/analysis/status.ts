import { STATE_TRANSITION_STATUS_NOTE } from '../model/stateTransitions';
import { TRANSITION_STATUS_NOTE } from '../model/transitions';
import { type ElementKind, type LayerId, type ModelElement, type ModelGraph, KIND_ORDER, LAYERS } from './graph';
import type { ModelInput } from './model';

/**
 * on-hold    : 保留（検証・評価手法の設計などを保留）
 * provisional: 暫定（今後再検討する）
 * placeholder: 係数・基準の仮置き
 * open       : 未決・未モデル化（本文に「未決」「未定」「まだ…変数がない」など）
 * todo       : 未着手
 */
export type MarkKind = 'on-hold' | 'provisional' | 'placeholder' | 'open' | 'todo';

export const MARK_KINDS: MarkKind[] = ['on-hold', 'provisional', 'placeholder', 'open', 'todo'];

export const markLabel: Record<MarkKind, string> = {
  'on-hold': '保留',
  provisional: '暫定',
  placeholder: '仮置き',
  open: '未決・未モデル化',
  todo: '未着手',
};

export interface StatusMark {
  kind: MarkKind;
  /** status: status 項目／text: 本文の印／issue: 論点 OI の関連要素 */
  via: 'status' | 'text' | 'issue';
  /** どこから拾ったか（項目名・本文の見出し・OI の ID） */
  source: string;
  snippet: string;
}

const TEXT_PATTERNS: { kind: MarkKind; re: RegExp }[] = [
  { kind: 'on-hold', re: /保留/ },
  { kind: 'provisional', re: /暫定/ },
  { kind: 'placeholder', re: /仮置き/ },
  { kind: 'open', re: /未決|未定|未設計/ },
  { kind: 'open', re: /(?:変数|モデル)[^。]{0,10}まだ|まだ[^。]{0,15}(?:変数|モデル)/ },
  { kind: 'todo', re: /未着手/ },
];

/** 本文の、印を含む一文 */
function sentenceAround(text: string, re: RegExp): string | null {
  const m = re.exec(text);
  if (!m) return null;
  const start = Math.max(text.lastIndexOf('。', m.index) + 1, 0);
  const endIdx = text.indexOf('。', m.index);
  return text.slice(start, endIdx === -1 ? undefined : endIdx + 1).trim();
}

/** 要素ごとの状態の印。本体の印（status 項目・本文）と、論点 OI からの印を分けて持つ */
export function statusMarks(m: ModelInput, g: ModelGraph): Map<string, StatusMark[]> {
  const marks = new Map<string, StatusMark[]>();
  const push = (id: string, mk: StatusMark) => {
    if (!g.byId.has(id)) return;
    const list = marks.get(id) ?? [];
    if (!list.some((x) => x.kind === mk.kind && x.via === mk.via && x.source === mk.source)) list.push(mk);
    marks.set(id, list);
  };

  for (const r of m.requirements) {
    if (r.status) push(r.id, { kind: r.status, via: 'status', source: 'status', snippet: r.statusNote ?? '' });
  }
  for (const o of m.openIssues) push(o.id, { kind: o.status, via: 'status', source: 'status', snippet: o.title });
  for (const tp of m.transitions) push(tp.id, { kind: tp.status, via: 'status', source: 'status', snippet: TRANSITION_STATUS_NOTE });
  for (const gr of m.transitionGroups) push(gr.code, { kind: 'provisional', via: 'status', source: 'status', snippet: `群は、感情の遷移（仮説）の分類。${TRANSITION_STATUS_NOTE}` });
  for (const st of m.stateTransitions) push(st.id, { kind: st.status, via: 'status', source: 'status', snippet: STATE_TRANSITION_STATUS_NOTE });
  for (const [state, p] of Object.entries(m.contextProgress)) {
    if (p === 'todo') push(state, { kind: 'todo', via: 'status', source: 'コンテキスト（contextProgress）', snippet: `${state} のコンテキストは未着手` });
  }

  // 本文の印（論点そのものは除く）
  for (const e of g.elements) {
    if (e.kind === 'issue') continue;
    for (const [label, text] of e.texts) {
      for (const p of TEXT_PATTERNS) {
        const s = sentenceAround(text, p.re);
        if (s) push(e.id, { kind: p.kind, via: 'text', source: label, snippet: s });
      }
    }
  }

  // 論点 OI の関連要素
  for (const o of m.openIssues) {
    for (const r of [...o.relates, ...(o.refs ?? [])]) {
      push(r, { kind: o.status, via: 'issue', source: o.id, snippet: o.title });
      if (/仮置き/.test(o.detail)) push(r, { kind: 'placeholder', via: 'issue', source: o.id, snippet: sentenceAround(o.detail, /仮置き/) ?? '' });
    }
  }
  return marks;
}

export const ownMarks = (marks: StatusMark[] | undefined) => (marks ?? []).filter((x) => x.via !== 'issue');

export interface KindSummary {
  layer: LayerId;
  kind: ElementKind;
  total: number;
  /** 本体に印のない要素（設計済み） */
  designed: number;
  /** 本体の印ごとの要素 */
  marked: Record<MarkKind, string[]>;
  /** 論点 OI の関連要素 */
  inIssues: string[];
  /** 種類ごとの補足（出どころの内訳など） */
  notes: string[];
}

/** 層・種類ごとの要素数と状態 */
export function summarize(m: ModelInput, g: ModelGraph, marks: Map<string, StatusMark[]>): KindSummary[] {
  const out: KindSummary[] = [];
  for (const layer of LAYERS) {
    for (const kind of KIND_ORDER) {
      const els = g.elements.filter((e) => e.layer === layer.id && e.kind === kind);
      if (els.length === 0) continue;
      const marked = Object.fromEntries(MARK_KINDS.map((k) => [k, [] as string[]])) as Record<MarkKind, string[]>;
      let designed = 0;
      const inIssues: string[] = [];
      for (const e of els) {
        const own = ownMarks(marks.get(e.id));
        if (own.length === 0) designed++;
        for (const k of new Set(own.map((x) => x.kind))) marked[k].push(e.id);
        if ((marks.get(e.id) ?? []).some((x) => x.via === 'issue')) inIssues.push(e.id);
      }
      out.push({ layer: layer.id, kind, total: els.length, designed, marked, inIssues, notes: kindNotes(m, kind, els) });
    }
  }
  return out;
}

function kindNotes(m: ModelInput, kind: ElementKind, els: ModelElement[]): string[] {
  switch (kind) {
    case 'requirement': {
      const oi = m.openIssues.find((o) => /仮置き/.test(o.detail) && o.relates.some((r) => els.some((e) => e.id === r)));
      return [`検証基準：検証指標の直近12週平均が ${m.stateThreshold} 以上${oi ? `（${oi.id} で仮置き）` : ''}`];
    }
    case 'leaf': {
      const derivedOnly = els.filter((e) => {
        const n = m.decompNodes.find((x) => x.id === e.id);
        const fs = (n?.failures ?? []).map((f) => m.decompFailures.find((x) => x.id === f));
        return fs.length > 0 && fs.every((f) => f?.origin === 'derived');
      });
      const withC = m.decompNodes.filter((n) => n.level === 3 && (n.constraints?.length ?? 0) > 0);
      return [`失敗モードが分解で書き起こしたもの（derived）だけの葉：${derivedOnly.length}`, `制約（暫定）が付いた葉：${withC.length}`];
    }
    case 'failure': {
      const prior = m.decompFailures.filter((f) => f.origin === 'prior').length;
      return [`既存モデル由来（prior）${prior}・分解で書き起こし（derived）${m.decompFailures.length - prior}`];
    }
    case 'interface': {
      const given = m.logicalInterfaces.filter((i) => i.source === 'given');
      const derived = m.logicalInterfaces.filter((i) => i.source === 'derived');
      return [`元の設計（given）${given.map((i) => i.id).join('・')}`, `N² 分析で補完（derived）${derived.map((i) => i.id).join('・') || 'なし'}`];
    }
    case 'physical': {
      const c = (k: string) => m.physicalElements.filter((p) => p.kind === k).length;
      return [`MVP ${c('mvp')}・従来型 ${c('conventional')}・アンチパターン ${c('antipattern')}`];
    }
    case 'scene': {
      const c = (k: string) => Object.values(m.sceneScope).filter((s) => s.scope === k).length;
      return [`主役 ${c('main')}・補助 ${c('assist')}・上限管理 ${c('limit')}`];
    }
    case 'transition': {
      const by = m.transitionGroups.map((gr) => `${gr.name} ${m.transitions.filter((x) => x.group === gr.id).length}`);
      return [by.join('・'), `人をまたぐ（伝播）${m.transitions.filter((x) => x.crossPerson).length}`, 'すべて仮説（暫定）。ループ・シミュレーション・S と T の定義には反映していない'];
    }
    case 'stateTransition': {
      const by = m.stateTransitionKinds.map((k) => `${k.name} ${m.stateTransitions.filter((x) => x.kind === k.id).length}`);
      const tps = new Set(m.transitionHypotheses.map((h) => h.transition));
      return [by.join('・'), `感情の遷移ごとの仮説 ${m.transitionHypotheses.length}（対象の感情の遷移 ${tps.size}）`, 'すべて仮説（暫定）。T の定義・葉の依存・ループ・シミュレーションには反映していない'];
    }
    case 'loop':
      return [`自己強化 R ${m.causalLoops.filter((l) => l.type === 'R').length}・バランス B ${m.causalLoops.filter((l) => l.type === 'B').length}`];
    case 'contextItem': {
      const by = new Map<string, number>();
      for (const c of m.contextItems) by.set(c.state, (by.get(c.state) ?? 0) + 1);
      const todo = Object.entries(m.contextProgress)
        .filter(([, v]) => v === 'todo')
        .map(([k]) => k);
      return [
        `項目のある T：${[...by].map(([k, v]) => `${k}（${v}）`).join('・')}`,
        `未着手の T：${todo.join('・') || 'なし'}`,
        '各項目は「何を想定すべきか」まで。組織ごとの値はまだ入っていない（値の欄がない）',
      ];
    }
    case 'object': {
      const c = (z: string) => m.ctxObjects.filter((o) => o.zone === z).length;
      return [`設計対象 ${c('design')}・調整可能な隣接 ${c('adjacent')}・所与 ${c('given')}`];
    }
    default:
      return [];
  }
}
