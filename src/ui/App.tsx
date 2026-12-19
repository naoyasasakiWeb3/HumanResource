import { useMemo, useState } from 'react';
import { composeFromMeasures } from '../model/physical';
import { requirements } from '../model/rflp';
import { simulate } from '../sim/engine';
import { DEFAULT_WEEKS, scenarios } from '../sim/scenarios';
import type { SimConfig } from '../sim/types';
import { ContextView } from './ContextView';
import { DecompositionView } from './DecompositionView';
import { ExplorerView } from './ExplorerView';
import { initialExploreNav, pushNav, type ExploreNav } from './exploreNav';
import { LoopView } from './LoopView';
import { MatrixView } from './MatrixView';
import { OverviewView } from './OverviewView';
import { PurposeView } from './PurposeView';
import { SimView } from './SimView';
import { StatusView } from './StatusView';
import { SysmlView } from './SysmlView';
import { TraceView } from './TraceView';
import { TransitionView } from './TransitionView';

const TABS = [
  { id: 'purpose', label: '目的とスコープ' },
  { id: 'decomp', label: '要求の分解' },
  { id: 'context', label: 'コンテキスト' },
  { id: 'overview', label: '全体像' },
  { id: 'trace', label: 'RFLP トレーサビリティ' },
  { id: 'matrix', label: 'シーン × 制御対象 / N²' },
  { id: 'sim', label: 'シミュレーション' },
  { id: 'loops', label: '因果ループ図' },
  { id: 'transitions', label: '感情の遷移' },
  { id: 'sysml', label: 'SysML v2' },
  { id: 'explore', label: '辿る' },
  { id: 'status', label: '状況と次の論点' },
] as const;

type TabId = (typeof TABS)[number]['id'];

export interface AppState {
  scenarioId: string | null;
  measures: string[];
  config: SimConfig;
  custom: boolean;
}

const statusOf = (id: string) => requirements.find((r) => r.id === id)?.status;

const initialScenario = scenarios.find((s) => s.id === 'mvp')!;

export function App() {
  const [tab, setTab] = useState<TabId>('purpose');
  const [state, setState] = useState<AppState>({
    scenarioId: initialScenario.id,
    measures: initialScenario.measures,
    config: { ...composeFromMeasures(initialScenario.measures), weeks: DEFAULT_WEEKS },
    custom: false,
  });
  const result = useMemo(() => simulate(state.config), [state.config]);
  const [exploreNav, setExploreNav] = useState<ExploreNav>(initialExploreNav);
  const openInExplorer = (id: string) => {
    setExploreNav((n) => pushNav(n, id));
    setTab('explore');
  };

  const setMeasures = (measures: string[], scenarioId: string | null = null) =>
    setState({ scenarioId, measures, config: { ...composeFromMeasures(measures), weeks: DEFAULT_WEEKS }, custom: false });
  const setConfig = (config: SimConfig) => setState((s) => ({ ...s, config, custom: true, scenarioId: null }));

  const scenarioName = state.custom
    ? 'カスタム設定'
    : (scenarios.find((s) => s.id === state.scenarioId)?.name ?? `施策 ${state.measures.length} 件`);

  return (
    <div className="app">
      <header>
        <div className="title">
          <h1>能動性システム MBSE モデラー</h1>
          <span>人を取り巻く「環境・情報・権限・評価」の相互作用系を RFLP で設計・検証する</span>
        </div>
        <div className="status" title="現在の設計に対する要求・制約の検証結果">
          <span className="status-name">{scenarioName}</span>
          <span className="prov-note" title="R0 の検証・評価手法は保留、C1〜C3 は暫定（点線の枠）。詳細は「目的とスコープ」の冒頭。">
            点線＝保留・暫定
          </span>
          {[...result.summary.checks.slice(0, 1), null, ...result.summary.checks.slice(1)].map((c) =>
            c ? (
              <span
                key={c.id}
                className={`pill ${c.pass ? 'ok' : 'ng'} ${statusOf(c.id) ? 'prov' : ''}`}
                title={`${c.name}: ${c.value}（基準 ${c.threshold}）${statusOf(c.id) ? `\n【${statusOf(c.id) === 'on-hold' ? '検証・評価手法は保留' : '暫定'}】${requirements.find((r) => r.id === c.id)?.statusNote ?? ''}` : ''}`}
              >
                {c.id} {c.pass ? '✓' : '✗'}
              </span>
            ) : (
              <span
                key="T"
                className={`pill ${result.summary.stateChecks.every((x) => x.pass) ? 'ok' : 'ng'}`}
                title={result.summary.stateChecks.map((x) => `${x.id} ${x.name}: ${x.value} ${x.pass ? '✓' : '✗'}`).join('\n')}
              >
                T {result.summary.stateChecks.filter((x) => x.pass).length}/{result.summary.stateChecks.length}
              </span>
            ),
          )}
        </div>
      </header>
      <nav>
        {TABS.map((t) => (
          <button key={t.id} className={tab === t.id ? 'active' : ''} onClick={() => setTab(t.id)}>
            {t.label}
          </button>
        ))}
      </nav>
      <main>
        {tab === 'purpose' && <PurposeView result={result} />}
        {tab === 'decomp' && <DecompositionView />}
        {tab === 'context' && <ContextView />}
        {tab === 'overview' && <OverviewView onNavigate={(t) => setTab(t as TabId)} />}
        {tab === 'trace' && <TraceView activeMeasures={state.measures} />}
        {tab === 'matrix' && <MatrixView result={result} />}
        {tab === 'sim' && <SimView state={state} result={result} setMeasures={setMeasures} setConfig={setConfig} />}
        {tab === 'loops' && <LoopView result={result} />}
        {tab === 'transitions' && <TransitionView onOpen={openInExplorer} />}
        {tab === 'sysml' && <SysmlView />}
        {tab === 'explore' && <ExplorerView nav={exploreNav} setNav={setExploreNav} onShowStatus={() => setTab('status')} />}
        {tab === 'status' && <StatusView onOpen={openInExplorer} />}
      </main>
    </div>
  );
}
