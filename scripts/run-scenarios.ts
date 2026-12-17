import { simulate } from '../src/sim/engine';
import { scenarioConfig, scenarios } from '../src/sim/scenarios';
import { sensitivity } from '../src/sim/sensitivity';

const pad = (s: string, n: number) => s + ' '.repeat(Math.max(0, n - [...s].length * 2));

for (const s of scenarios) {
  const r = simulate(scenarioConfig(s));
  const m = r.summary;
  const last = r.states[r.states.length - 1];
  const checks = m.checks.map((c) => `${c.id}:${c.pass ? '○' : '×'}`).join(' ');
  console.log(
    `${pad(s.name, 36)} 行動12w=${m.meanActionLast12.toFixed(3)} peak=${m.peakAction.toFixed(3)} 持続=${m.persistence.toFixed(2)} ` +
      `Ecru=${m.finalCruiseEnergy.toFixed(2)} H=${last.helplessness.toFixed(2)} T=${last.trust.toFixed(2)} G=${m.maxFormalizationLateHalf.toFixed(2)} ` +
      `Fa=${last.fatigue.toFixed(2)} S8=${last.x.S8.toFixed(2)} S7=${last.x.S7.toFixed(2)} ` +
      `Eign(max/end)=${Math.max(...r.states.map((x) => x.ignitionEnergy)).toFixed(2)}/${last.ignitionEnergy.toFixed(2)} | ${checks}`,
  );
  if (process.argv.includes('--levers')) {
    for (const e of sensitivity(scenarioConfig(s)).slice(0, 4)) console.log(`    ${e.delta >= 0 ? '+' : ''}${e.delta.toFixed(3)}  ${e.lever.label}`);
  }
}
