import { composeFromMeasures } from '../model/physical';
import type { SimConfig } from './types';

export interface Scenario {
  id: string;
  name: string;
  hypothesis: string;
  measures: string[];
}

export const MVP_MEASURES = ['P11', 'P12', 'P13', 'P14', 'P15', 'P16', 'P17', 'P18', 'P19'];

export const scenarios: Scenario[] = [
  {
    id: 'baseline',
    name: '現状（施策なし）',
    hypothesis: '半期・減点評価、別系統の情報、失敗時の介入が残る典型的な組織。能動行動はほぼ発生しない。',
    measures: [],
  },
  {
    id: 'lecture',
    name: '講話・社内報・表彰型',
    hypothesis: 'u1（理念・情報）だけを単発で入力。点火はするが u2・u3・u4 がゼロのため持続へハンドオーバーできず熱散逸する。',
    measures: ['P01', 'P02', 'P03', 'P04'],
  },
  {
    id: 'visibility-only',
    name: '課題の可視化のみ',
    hypothesis: 'L1×L3 の負の干渉。課題は見えるが裁量がないため、学習性無力感が蓄積して系が停止する。',
    measures: ['P14', 'P11'],
  },
  {
    id: 'quota',
    name: 'ノルマ化・回数KPI',
    hypothesis: 'トリガーを義務化し件数で評価。行動件数は出るが S8（自律）が死に、形骸化（グッドハート）が進む。',
    measures: ['P11', 'P14', 'P15', 'P21', 'P22'],
  },
  {
    id: 'delegate-micromanage',
    name: '権限委譲＋失敗時介入',
    hypothesis: 'L3×L4 の負の干渉。枠は与えたが失敗した瞬間に介入するため、信頼系が破綻する。',
    measures: ['P11', 'P12', 'P14', 'P15', 'P23'],
  },
  {
    id: 'mvp-slow',
    name: 'MVP − 高速フィードバック',
    hypothesis: 'MVP から週次レビューとピア称賛を抜いた構成（半期評価のみ）。行動は出るが、遅延で S7・S9 への強化が届かず要求水準に達しない。',
    measures: ['P11', 'P12', 'P13', 'P14', 'P17', 'P18', 'P19'],
  },
  {
    id: 'mvp',
    name: 'MVP（マイクロ実験・高速循環）',
    hypothesis: 'R・F・L のトレーサビリティを満たす最小構成。点火（u1×u2）→ 増幅（u3）→ 持続（u4×u5）のハンドオーバーが成立する。',
    measures: MVP_MEASURES,
  },
  {
    id: 'mvp-kpi',
    name: 'MVP ＋ 回数KPI（自己修復あり）',
    hypothesis: 'MVP に回数KPIを追加。形骸化が始まるが、形骸化モニタ（C3）が検知・補正する。',
    measures: [...MVP_MEASURES, 'P21'],
  },
  {
    id: 'mvp-kpi-norepair',
    name: 'MVP ＋ 回数KPI（自己修復なし）',
    hypothesis: '形骸化モニタを外すと、回数KPIによるグッドハートが進行し、フィードバックの意味が失われていく（C3 違反）。',
    measures: [...MVP_MEASURES.filter((m) => m !== 'P19'), 'P21'],
  },
];

export const DEFAULT_WEEKS = 52;

export function scenarioConfig(s: Scenario, weeks = DEFAULT_WEEKS): SimConfig {
  return { ...composeFromMeasures(s.measures), weeks };
}
