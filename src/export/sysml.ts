import { controls, controlSceneLinks } from '../model/controls';
import { causalLoops } from '../model/loops';
import { physicalElements } from '../model/physical';
import { functions, logicalInterfaces, logicalSubsystems, requirements } from '../model/rflp';
import { aspects, contextItems } from '../model/context';
import { ctxObjects, flowKindLabel, kindLabel, objectOf, workScenes, zoneLabel } from '../model/contextObjects';
import { decompNodes, parentIdOf, sharedGroups } from '../model/decomposition';
import { openIssues } from '../model/openIssues';
import { scenes } from '../model/scenes';
import { guardedSceneLinks, targetStates } from '../model/scope';
import { buildTraceGraph } from '../model/traceability';

const q = (s: string) => `'${s.replace(/'/g, "\\'")}'`;
const doc = (s: string, indent: string) => `${indent}doc /* ${s.replace(/\*\//g, '* /')} */`;
const sid = (id: string) => id.replace(/[-.]/g, '_');
const PACKAGES = ['R 要求', 'F 機能', 'L 論理', '操作量 u', 'アクター内部状態 x', 'P 物理'];
const importsExcept = (self: string) =>
  PACKAGES.filter((p) => p !== self).map((p) => `    private import ${q(p)}::*;`);

/** モデルを SysML v2 テキスト記法に変換する（外部 MBSE ツールとの連携用） */
export function toSysML(): string {
  const L: string[] = [];
  const push = (...lines: string[]) => L.push(...lines);

  push(`package ${q('能動性システム')} {`);
  push(doc('人を取り巻く環境・情報・権限・評価の相互作用系（SoI）。人の内部状態は直接制御せず、操作量 u を介して間接駆動する。', '  '));
  push('  import ScalarValues::*;', '');

  push(`  package ${q('R 要求')} {`);
  const kindNote = { objective: '最上位目的（妥当性確認の対象）', requirement: 'システム要求（検証の対象）', constraint: '制約' } as const;
  for (const r of requirements) {
    push(
      `    requirement def <${r.id}> ${q(r.name)} {`,
      doc(r.text, '      '),
      `      // 種別: ${kindNote[r.kind]}${r.parent ? `／導出元: ${r.parent}` : ''}`,
      `      // 検証: ${r.verification}`,
      '    }',
    );
  }
  push('  }', '');

  push(`  package ${q('F 機能')} {`);
  for (const f of functions) push(`    action def <${f.id}> ${q(f.name)} {`, doc(`${f.nameEn}: ${f.description}`, '      '), '    }');
  push('  }', '');

  push(`  package ${q('L 論理')} {`);
  push(...importsExcept('L 論理'));
  for (const l of logicalSubsystems) push(`    part def <${l.id}> ${q(l.name)} {`, doc(l.scope, '      '), '    }');
  for (const i of logicalInterfaces) {
    push(
      `    interface def <${sid(i.id)}> ${q(`${i.pair[0]}×${i.pair[1]}`)} {`,
      `      end a : ${i.pair[0]};`,
      `      end b : ${i.pair[1]};`,
      doc(`[${i.source}] 失敗モード: ${i.failureMode} / 設計解: ${i.design}`, '      '),
      '    }',
    );
  }
  push('  }', '');

  push(`  package ${q('操作量 u')} {`);
  for (const u of controls) {
    push(`    attribute def <${u.id}> ${q(u.name)} :> Real {`, doc(`${u.description} 失敗モード: ${u.failureMode}`, '      '), '    }');
  }
  push('  }', '');

  push(`  package ${q('アクター内部状態 x')} {`);
  push(...importsExcept('アクター内部状態 x'));
  push(`    part def ${q('構成員')} {`);
  for (const s of scenes) push(`      attribute <${s.id}> ${q(s.name)} : Real; // ${s.target}×${s.polarity} / ${s.role}`);
  push('    }');
  for (const k of controlSceneLinks) {
    push(`    dependency drive_${k.control}_${k.scene} from ${k.control} to ${k.scene}; // ${k.strength === 2 ? '◎ 主駆動' : '○ 補助'}`);
  }
  push('  }', '');

  push(`  package ${q('P 物理')} {`);
  for (const p of physicalElements) {
    push(`    part def <${p.id}> ${q(p.name)} {`, doc(`[${p.kind}] ${p.description}`, '      '), '    }');
  }
  push('  }', '');

  push(`  package ${q('トレーサビリティ')} {`);
  push(...importsExcept(''));
  const { edges } = buildTraceGraph();
  for (const e of edges) {
    const from = sid(e.from);
    const to = sid(e.to);
    if (e.kind === 'satisfy') push(`    #satisfy dependency ${from} to ${to};`);
    else if (e.kind === 'perform') push(`    allocate ${to} to ${from};`);
    else push(`    dependency ${e.kind}_${from}_${to} from ${from} to ${to};`);
  }
  push('  }', '');

  push(`  package ${q('根拠（仮説）')} {`);
  push('    // 以下は要求ではなく設計上の仮説。T の検証（built right）とは別に、R0 と S による妥当性確認（right system）で確かめる。');
  for (const t of targetStates) {
    const ss = [...t.scenes.map((x) => x), ...guardedSceneLinks.filter((g) => g.state === t.id).map((g) => `${g.scene}(上限管理)`)];
    push(`    // ${t.id} → ${ss.length ? ss.join(', ') : '（感情状態ではなく、S を行動に変換する環境の門）'} → R0`);
  }
  push('  }', '');

  push(`  package ${q('要求の分解')} {`);
  push('    // 第1階層 T → 第2階層 成立条件 → 第3階層 具体要求（葉）。要求文は「〜な状態が成立していること」の形。');
  for (const n of decompNodes) {
    push(
      `    requirement def <${sid(n.id)}> ${q(n.name)} {`,
      `      // 階層: 第${n.level}階層／導出元: ${parentIdOf(n.id) || n.id.split('.')[0]}${n.axis ? `／分ける軸: ${n.axis}` : ''}`,
      ...(n.dependsOn?.length ? [`      // 依存: ${n.dependsOn.join(', ')}`] : []),
      ...(n.constraints?.length ? [`      // 関連する制約（暫定）: ${n.constraints.join(', ')}`] : []),
      ...(n.failures?.length ? [`      // 既知の失敗モード: ${n.failures.join(', ')}`] : []),
      '    }',
    );
  }
  for (const sg of sharedGroups) push(`    // 共有条件 ${sg.id} ${sg.name}: ${sg.leaves.join(', ')}`);
  push('  }', '');

  push(`  package ${q('保留・暫定の論点')} {`);
  for (const o of openIssues) push(`    // ${o.id} [${o.status === 'on-hold' ? '保留' : '暫定'}] ${o.title}（関連: ${o.relates.join(', ')}）: ${o.detail}`);
  push('  }', '');

  push(`  package ${q('コンテキスト：オブジェクト')} {`);
  push('    // 設計対象の周囲にいるオブジェクト。人は人物ではなく役割で扱う。zone: design=設計対象／adjacent=調整可能な隣接／given=所与');
  for (const o of ctxObjects) {
    push(
      `    part def <ctx_${o.id}> ${q(o.name)} {`,
      doc(`[${kindLabel[o.kind]}／${zoneLabel[o.zone].name}] ${o.desc} 考慮すべきこと: ${o.watch}`, '      '),
      `      // 運ぶ変数: ${o.carries.length ? o.carries.join(', ') : '—'}／論理: ${o.logical.length ? o.logical.join(', ') : '—'}`,
      '    }',
    );
  }
  push('  }', '');

  push(`  package ${q('コンテキスト：業務場面')} {`);
  push('    // W1〜W9。構成員を中心とした、オブジェクト間のやりとり。心理的シーン S1〜S10 とは別。');
  for (const sc of workScenes) {
    push(`    // ${sc.id} ${sc.name}（関わる T: ${sc.states.join(', ')}）: ${sc.desc}`);
    if (sc.notes.T1) push(`    //   T1 との関係: ${sc.notes.T1}`);
    sc.flows.forEach((f, i) =>
      push(`    //   ${i + 1}. ${objectOf(f.from).name} → ${objectOf(f.to).name} [${flowKindLabel[f.kind]}] ${f.label}${f.carries.length ? `（${f.carries.join(', ')}）` : ''}`),
    );
  }
  push('  }', '');

  push(`  package ${q('コンテキスト：点検の観点')} {`);
  push('    // 側面は「設計者が答えなければならない問いの種類」で切る。値は未設定（組織を調べて埋める）。');
  for (const a of aspects) push(`    // ${a.id} ${a.name}（${a.nameEn}）: ${a.question}`);
  for (const c of contextItems) push(`    // ${c.id} [${c.aspect}] ${c.key ? '★ ' : ''}${c.name}: ${c.impact}`);
  push('  }', '');

  push(`  package ${q('因果ループ')} {`);
  for (const loop of causalLoops) push(`    // ${loop.id} [${loop.type}] ${loop.name}: ${loop.path.join(' → ')}`);
  push('  }');
  push('}');
  return L.join('\n') + '\n';
}
