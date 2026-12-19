import { describe, expect, it } from 'vitest';
import { simulate } from '../src/sim/engine';
import { scenarioConfig, scenarios } from '../src/sim/scenarios';
import { STATE_IDS, stateIndicators, summarizeStates } from '../src/sim/targetStates';
import type { SimResult } from '../src/sim/types';

const run = (id: string): SimResult => simulate(scenarioConfig(scenarios.find((s) => s.id === id)!));
const check = (r: SimResult, id: string) => r.summary.checks.find((c) => c.id === id)!.pass;
const max = (vs: number[]) => Math.max(...vs);

describe('設計仮説の検証（シミュレーション）', () => {
  const baseline = run('baseline');
  const mvp = run('mvp');

  it('MVP のみが R0・T1〜T8・C1〜C3 をすべて満たす', () => {
    for (const s of scenarios) {
      const r = simulate(scenarioConfig(s));
      const expected = s.id === 'mvp' || s.id === 'mvp-kpi';
      expect(r.summary.allPass, s.name).toBe(expected);
    }
  });

  it('講話型は点火エネルギーを一時的に上げるが、行動にはほぼ変換されない（熱散逸）', () => {
    const r = run('lecture');
    expect(max(r.states.map((s) => s.ignitionEnergy))).toBeGreaterThan(max(baseline.states.map((s) => s.ignitionEnergy)) + 0.05);
    expect(r.summary.meanActionLast12).toBeLessThan(baseline.summary.meanActionLast12 + 0.02);
  });

  it('講話型は手段を渡さず危機感だけを入力するため、無力感をむしろ悪化させる', () => {
    expect(run('lecture').summary.finalHelplessness).toBeGreaterThan(baseline.summary.finalHelplessness);
  });

  it('L1×L3：可視化のみでは学習性無力感が蓄積する', () => {
    const r = run('visibility-only');
    expect(r.summary.finalHelplessness).toBeGreaterThan(0.8);
    expect(check(r, 'R0')).toBe(false);
  });

  it('ノルマ化は件数を出すが S8（自律）が死に、形骸化と疲弊が進む', () => {
    const r = run('quota');
    const last = r.states[r.states.length - 1];
    expect(r.summary.peakAction).toBeGreaterThan(0.2);
    expect(r.summary.persistence).toBeLessThan(0.7);
    expect(last.x.S8).toBeLessThan(0.1);
    expect(last.formalization).toBeGreaterThan(0.6);
    expect(last.fatigue).toBeGreaterThan(0.8);
  });

  it('L3×L4：権限委譲しても失敗時に介入すると信頼が破綻する', () => {
    const r = run('delegate-micromanage');
    expect(r.summary.finalTrust).toBeLessThan(baseline.summary.finalTrust);
  });

  it('C2：フィードバック遅延が大きいと持続系への強化が届かず要求未達', () => {
    const slow = run('mvp-slow');
    expect(check(slow, 'R0')).toBe(false);
    expect(slow.summary.finalCruiseEnergy).toBeLessThan(mvp.summary.finalCruiseEnergy);
  });

  it('C3：回数KPIを入れても形骸化モニタがあれば補正され、なければ破綻する', () => {
    expect(check(run('mvp-kpi'), 'C3')).toBe(true);
    expect(check(run('mvp-kpi-norepair'), 'C3')).toBe(false);
  });

  it('システム要求 T：MVP では T1〜T8 のすべてが現状より上がり、すべて検証基準を満たす', () => {
    const b = baseline.summary.stateIndicators;
    const m = mvp.summary.stateIndicators;
    for (const id of STATE_IDS) expect(m[id], id).toBeGreaterThan(b[id]);
    expect(mvp.summary.stateChecks.every((c) => c.pass)).toBe(true);
    expect(baseline.summary.stateChecks.some((c) => c.pass)).toBe(false);
  });

  it('システム要求 T：検証指標は感情状態 S を参照しない（S を書き換えても T は変わらない）', () => {
    const s0 = mvp.states[30];
    const s1 = { ...s0, x: Object.fromEntries(Object.keys(s0.x).map((k) => [k, 0])) as typeof s0.x };
    expect(stateIndicators(s1, mvp.config)).toEqual(stateIndicators(s0, mvp.config));
  });

  it('システム要求 T：ノルマ化は T3（自分で決めている感覚）を MVP の半分未満に抑え込む', () => {
    expect(run('quota').summary.stateIndicators.T3).toBeLessThan(mvp.summary.stateIndicators.T3 * 0.5);
  });

  it('システム要求 T：講話型は T1 がわずかに上がるだけで、T2（動ける）は動かない', () => {
    const l = run('lecture').summary.stateIndicators;
    const b = baseline.summary.stateIndicators;
    expect(l.T1).toBeGreaterThanOrEqual(b.T1);
    expect(l.T2 - b.T2).toBeLessThan(0.02);
    expect(run('lecture').summary.stateChecks.some((c) => c.pass)).toBe(false);
  });

  it('システム要求 T：遅延が長いと T4 が、失敗時介入があると T5 が落ちる（C2・IF-34 に対応）', () => {
    expect(run('mvp-slow').summary.stateChecks.find((c) => c.id === 'T4')!.pass).toBe(false);
    expect(run('delegate-micromanage').summary.stateChecks.find((c) => c.id === 'T5')!.pass).toBe(false);
  });

  it('システム要求 T8：結果が遅れて返ると手がかりが届かず、ノルマ化・形骸化すると次の課題が自分のものでなくなり、T8 が落ちる', () => {
    const t8 = (id: string) => run(id).summary.stateChecks.find((c) => c.id === 'T8')!.pass;
    expect(t8('mvp')).toBe(true);
    expect(t8('mvp-slow')).toBe(false);
    expect(t8('quota')).toBe(false);
    expect(run('mvp-kpi-norepair').summary.stateIndicators.T8).toBeLessThan(mvp.summary.stateIndicators.T8);
  });

  it('妥当性確認：T をすべて満たしたシナリオは R0 も満たす／T 未達のシナリオは R0 も未達（モデル内の整合）', () => {
    for (const s of scenarios) {
      const r = simulate(scenarioConfig(s));
      const tAll = r.summary.stateChecks.every((c) => c.pass);
      expect(r.summary.checks[0].pass, s.name).toBe(tAll);
    }
  });

  it('summarizeStates は stateIndicators の直近12週平均である', () => {
    const last12 = mvp.states.slice(-12).map((s) => stateIndicators(s, mvp.config).T2);
    const mean = last12.reduce((a, b) => a + b, 0) / 12;
    expect(summarizeStates(mvp.states, mvp.config).T2).toBeCloseTo(mean, 10);
  });

  it('MVP では点火後に持続系（S7・S8・S9）へハンドオーバーする', () => {
    const last = mvp.states[mvp.states.length - 1];
    const first = baseline.states[baseline.states.length - 1];
    for (const id of ['S7', 'S8', 'S9'] as const) expect(last.x[id]).toBeGreaterThan(first.x[id] + 0.2);
    expect(mvp.summary.finalCruiseEnergy).toBeGreaterThan(baseline.summary.finalCruiseEnergy + 0.2);
  });
});
