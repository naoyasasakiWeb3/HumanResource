import { buildModelGraph, type ModelGraph } from './graph';
import { currentModel, type ModelInput } from './model';
import { findCandidates, type Candidate } from './rules';
import { statusMarks, summarize, type KindSummary, type StatusMark } from './status';

export interface Analysis {
  m: ModelInput;
  g: ModelGraph;
  marks: Map<string, StatusMark[]>;
  summary: KindSummary[];
  candidates: Candidate[];
}

/** モデルを読み、関係のグラフ・状態・問いの候補をまとめて求める */
export function analyze(m: ModelInput = currentModel()): Analysis {
  const g = buildModelGraph(m);
  const marks = statusMarks(m, g);
  return { m, g, marks, summary: summarize(m, g, marks), candidates: findCandidates(m, g, marks) };
}
