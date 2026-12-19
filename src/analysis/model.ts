import { aspects, contextItems, contextProgress, knownFailures, t1Chain } from '../model/context';
import { ctxObjects, itemRefs, workScenes } from '../model/contextObjects';
import { controlSceneLinks, controls } from '../model/controls';
import { decompFailures, decompNodes, sharedGroups } from '../model/decomposition';
import { causalLoops, loopEdges, loopNodes } from '../model/loops';
import { openIssues } from '../model/openIssues';
import { physicalElements } from '../model/physical';
import { functions, logicalInterfaces, logicalSubsystems, requirements } from '../model/rflp';
import { sceneDetails } from '../model/sceneDetail';
import { scenes } from '../model/scenes';
import { disturbances, guardedSceneLinks, sceneScope, STATE_THRESHOLD, stateLinks, targetStates } from '../model/scope';
import { stateTransitionKinds, stateTransitions, sustainedStates, transitionHypotheses } from '../model/stateTransitions';
import { buildTraceGraph, type TraceEdge } from '../model/traceability';
import { transitionGroups, transitions } from '../model/transitions';

/**
 * 分析が読むモデルの一式。分析の関数はこれだけを入力にする（モデルの定義は読むだけで変えない）。
 * テストでは、一部を差し替えた写しを渡して規則を確かめる。
 */
export interface ModelInput {
  requirements: typeof requirements;
  functions: typeof functions;
  logicalSubsystems: typeof logicalSubsystems;
  logicalInterfaces: typeof logicalInterfaces;
  controls: typeof controls;
  controlSceneLinks: typeof controlSceneLinks;
  physicalElements: typeof physicalElements;
  scenes: typeof scenes;
  sceneDetails: typeof sceneDetails;
  targetStates: typeof targetStates;
  sceneScope: typeof sceneScope;
  guardedSceneLinks: typeof guardedSceneLinks;
  stateLinks: typeof stateLinks;
  disturbances: typeof disturbances;
  stateThreshold: number;
  decompNodes: typeof decompNodes;
  decompFailures: typeof decompFailures;
  sharedGroups: typeof sharedGroups;
  loopNodes: typeof loopNodes;
  loopEdges: typeof loopEdges;
  causalLoops: typeof causalLoops;
  openIssues: typeof openIssues;
  /** 感情の遷移（仮説） */
  transitionGroups: typeof transitionGroups;
  transitions: typeof transitions;
  /** 状態の遷移（仮説）と、感情の遷移ごとの仮説 */
  stateTransitionKinds: typeof stateTransitionKinds;
  stateTransitions: typeof stateTransitions;
  transitionHypotheses: typeof transitionHypotheses;
  sustainedStates: typeof sustainedStates;
  aspects: typeof aspects;
  contextItems: typeof contextItems;
  contextProgress: typeof contextProgress;
  t1Chain: typeof t1Chain;
  knownFailures: typeof knownFailures;
  ctxObjects: typeof ctxObjects;
  workScenes: typeof workScenes;
  itemRefs: typeof itemRefs;
  /** RFLP の追跡エッジ（traceability.ts の buildTraceGraph をそのまま使う） */
  traceEdges: TraceEdge[];
}

/** いまのモデル（src/model の定義）を、分析の入力としてまとめる */
export function currentModel(): ModelInput {
  return {
    requirements,
    functions,
    logicalSubsystems,
    logicalInterfaces,
    controls,
    controlSceneLinks,
    physicalElements,
    scenes,
    sceneDetails,
    targetStates,
    sceneScope,
    guardedSceneLinks,
    stateLinks,
    disturbances,
    stateThreshold: STATE_THRESHOLD,
    decompNodes,
    decompFailures,
    sharedGroups,
    loopNodes,
    loopEdges,
    causalLoops,
    openIssues,
    transitionGroups,
    transitions,
    stateTransitionKinds,
    stateTransitions,
    transitionHypotheses,
    sustainedStates,
    aspects,
    contextItems,
    contextProgress,
    t1Chain,
    knownFailures,
    ctxObjects,
    workScenes,
    itemRefs,
    traceEdges: buildTraceGraph().edges,
  };
}
