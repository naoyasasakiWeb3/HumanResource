import { describe, expect, it } from 'vitest';
import { analyze } from '../src/analysis';
import { buildModelGraph, neighborsOf } from '../src/analysis/graph';
import { currentModel } from '../src/analysis/model';
import { flowText, pathText, stepIds, transitionsThrough } from '../src/analysis/transitions';
import { toSysML } from '../src/export/sysml';
import { loopNodes } from '../src/model/loops';
import { openIssues } from '../src/model/openIssues';
import { scenes } from '../src/model/scenes';
import { validateModel } from '../src/model/traceability';
import { transitionExternalRefs, transitionGroups, transitions } from '../src/model/transitions';

const base = currentModel();
const g = buildModelGraph(base);
/** 遷移を入れる前のモデル（既存の ID と混ざらないかを確かめるため） */
const gWithout = buildModelGraph({ ...base, transitions: [], transitionGroups: [], openIssues: base.openIssues.filter((o) => !(o.refs ?? []).some((r) => r.startsWith('TP-'))) });

const sceneIds = new Set<string>(scenes.map((s) => s.id));
const nodeIds = new Set(loopNodes.map((n) => n.id));
const exists = (ref: string) => g.byId.has(ref) || ref in transitionExternalRefs;

describe('感情の遷移：ID', () => {
  it('遷移の ID は重複せず、群の ID に番号を付けた形', () => {
    const ids = transitions.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const t of transitions) {
      const gr = transitionGroups.find((x) => x.id === t.group);
      expect(gr, t.id).toBeDefined();
      expect(t.id, t.id).toMatch(new RegExp(`^${gr!.code}\\d+$`));
    }
  });

  it('群の ID・名前は重複せず、群ごとの番号は 1 から抜けなく続く', () => {
    expect(new Set(transitionGroups.map((x) => x.id)).size).toBe(transitionGroups.length);
    expect(new Set(transitionGroups.map((x) => x.code)).size).toBe(transitionGroups.length);
    for (const gr of transitionGroups) {
      const nums = transitions.filter((t) => t.group === gr.id).map((t) => Number(t.id.slice(gr.code.length)));
      expect(nums.length, gr.id).toBeGreaterThan(0);
      expect(nums, gr.id).toEqual(nums.map((_, i) => i + 1));
    }
  });

  it('既存のモデルの ID（R・B・S・K・D・IF・OI など）と混ざらない', () => {
    for (const id of [...transitions.map((t) => t.id), ...transitionGroups.map((x) => x.code)]) {
      expect(gWithout.byCode.has(id), id).toBe(false);
      expect(g.byCode.get(id), id).toEqual([id]);
    }
  });
});

describe('感情の遷移：道筋と S', () => {
  it('道筋は2歩以上。S は実在し、ループ図の節は既存の節（S・u 以外）を指す', () => {
    for (const t of transitions) {
      expect(t.path.length, t.id).toBeGreaterThanOrEqual(2);
      for (const step of t.path) {
        if (step.kind === 'scene') {
          expect(step.scenes.length, t.id).toBeGreaterThan(0);
          for (const s of step.scenes) expect(sceneIds.has(s), `${t.id} ${s}`).toBe(true);
        } else if (step.kind === 'node') {
          expect(nodeIds.has(step.node), `${t.id} ${step.node}`).toBe(true);
          const n = loopNodes.find((x) => x.id === step.node)!;
          expect(['state', 'output'], `${t.id} ${step.node}`).toContain(n.kind);
        } else {
          // 結果のラベルは、新しい節を作らない（既存の節の ID・名前と重ならない）
          expect(nodeIds.has(step.label), `${t.id} ${step.label}`).toBe(false);
          expect(loopNodes.some((n) => n.label === step.label), `${t.id} ${step.label}`).toBe(false);
        }
      }
    }
  });

  it('降ろす・続く・失う S は実在する。降ろす・続く S は道筋の最初の歩にある', () => {
    for (const t of transitions) {
      for (const s of [...(t.release ?? []), ...(t.keeps ?? []), ...(t.loses ?? [])]) expect(sceneIds.has(s), `${t.id} ${s}`).toBe(true);
      const first = stepIds(t.path[0]);
      for (const s of [...(t.release ?? []), ...(t.keeps ?? [])]) expect(first, `${t.id} ${s}`).toContain(s);
    }
  });

  it('人をまたぐのは伝播だけで、誰の内側の状態か（who）も伝播だけが持つ', () => {
    for (const t of transitions) {
      expect(t.crossPerson, t.id).toBe(t.group === 'propagation');
      const hasWho = t.path.some((x) => x.kind === 'scene' && x.who);
      expect(hasWho, t.id).toBe(t.crossPerson);
    }
  });

  it('移行の外発の入口（S2・S3・S4）は降ろし、逆流の行き先は既存の節か結果のラベル', () => {
    for (const t of transitions.filter((x) => x.group === 'handover')) {
      for (const s of stepIds(t.path[0]).filter((x) => ['S2', 'S3', 'S4'].includes(x))) expect(t.release, t.id).toContain(s);
    }
    const labels = transitions.filter((x) => x.group === 'exit').flatMap((t) => t.path.flatMap((x) => (x.kind === 'label' ? [x.label] : [])));
    for (const l of ['重圧', '指示待ち', '退屈・挫折', '冷笑', 'しぼむ', '消える']) expect(labels).toContain(l);
  });

  it('すべて仮説（暫定）として印が付いている', () => {
    for (const t of transitions) expect(t.status, t.id).toBe('provisional');
    const { marks } = analyze();
    for (const t of transitions) expect(marks.get(t.id)?.some((x) => x.via === 'status' && x.kind === 'provisional'), t.id).toBe(true);
  });
});

describe('感情の遷移：既存要素との関係', () => {
  it('関係の ID がすべて実在する（モデルの要素か、モデル外の既存の箇所）', () => {
    for (const t of transitions) for (const r of t.relations) expect(exists(r.ref), `${t.id} → ${r.ref}`).toBe(true);
    for (const gr of transitionGroups) for (const r of gr.relations ?? []) expect(exists(r.ref), `${gr.code} → ${r.ref}`).toBe(true);
  });

  it('関係には、どういう関係かの説明がある', () => {
    for (const t of transitions) for (const r of t.relations) expect(r.note.trim().length, `${t.id} → ${r.ref}`).toBeGreaterThan(0);
  });

  it('伝播の論点 OI がある（保留。関係：TP-PR1・TP-PR2・R0・grandPurpose）', () => {
    const oi = openIssues.find((o) => (o.refs ?? []).includes('TP-PR1'));
    expect(oi).toBeDefined();
    expect(oi!.status).toBe('on-hold');
    for (const r of ['TP-PR1', 'TP-PR2', 'R0', 'grandPurpose']) expect(oi!.refs, r).toContain(r);
    for (const o of openIssues) for (const r of o.refs ?? []) expect(exists(r), `${o.id} → ${r}`).toBe(true);
    for (const t of transitions.filter((x) => x.group === 'propagation')) expect(t.relations.some((r) => r.ref === oi!.id), t.id).toBe(true);
  });

  it('既存の検証（validateModel）にエラーが無い', () => {
    expect(validateModel().filter((i) => i.severity === 'error')).toEqual([]);
  });
});

describe('感情の遷移：辿る・書き出し', () => {
  it('関係のグラフに、遷移と群の要素があり、道筋の S・節と関係でつながる', () => {
    for (const t of transitions) {
      expect(g.byId.get(t.id)?.layer, t.id).toBe('TP');
      for (const step of t.path) for (const id of stepIds(step)) expect(g.relations.some((r) => r.from === t.id && r.to === id), `${t.id} → ${id}`).toBe(true);
      for (const r of t.relations.filter((x) => g.byId.has(x.ref))) expect(g.relations.some((x) => x.from === t.id && x.to === r.ref && x.kind === 'tpRef'), `${t.id} → ${r.ref}`).toBe(true);
    }
    for (const gr of transitionGroups) expect(g.byId.get(gr.code)?.kind).toBe('transitionGroup');
  });

  it('S を選ぶと、出ていく遷移と入ってくる遷移が分かる', () => {
    const s7 = transitionsThrough(transitions, 'S7');
    expect(s7.incoming.map((t) => t.id)).toContain('TP-HO1'); // S1 → S7 → S8
    expect(s7.outgoing.map((t) => t.id)).toContain('TP-HO1');
    expect(s7.outgoing.map((t) => t.id)).toContain('TP-RI1'); // S7 → S1
    const s1 = transitionsThrough(transitions, 'S1');
    expect(s1.outgoing.map((t) => t.id)).toContain('TP-HO1');
    expect(s1.outgoing.map((t) => t.id)).not.toContain('TP-RI1');
    expect(s1.incoming.map((t) => t.id)).toContain('TP-RI1');
    expect(transitionsThrough(transitions, 'S2').released.map((t) => t.id)).toContain('TP-HO5');
    const ns = neighborsOf(g, 'S1').filter((n) => n.element.layer === 'TP');
    expect(ns.some((n) => n.element.id === 'TP-HO1' && n.relation.kind === 'tpFrom')).toBe(true);
    expect(ns.some((n) => n.element.id === 'TP-RI1' && n.relation.kind === 'tpTo')).toBe(true);
  });

  it('道筋を文字にできる', () => {
    expect(pathText(transitions.find((t) => t.id === 'TP-HO1')!)).toBe('S1 → S7 → S8');
    expect(flowText(transitions.find((t) => t.id === 'TP-HO5')!)).toBe('S2 → S8・S7（S2 は降ろす）');
    expect(pathText(transitions.find((t) => t.id === 'TP-PR1')!)).toBe('Aさんの S7・S9 → Bさんの S5・S1');
  });

  it('SysML の書き出しに「感情の遷移（仮説）」のパッケージがあり、すべての遷移が載る', () => {
    const s = toSysML();
    expect(s).toContain("package '感情の遷移（仮説）'");
    for (const t of transitions) expect(s, t.id).toContain(`// ${t.id} [`);
  });
});
