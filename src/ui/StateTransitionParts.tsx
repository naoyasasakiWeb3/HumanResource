import { Fragment } from 'react';
import type { ModelGraph } from '../analysis/graph';
import type { ModelInput } from '../analysis/model';
import {
  effectiveStages,
  hypothesesUsing,
  hypothesisLabel,
  outsidePrereqs,
  stageLink,
  stageLinkLabel,
  statePath,
  variantOf,
  variantSpan,
} from '../analysis/stateTransitions';
import type { StateTransition, TransitionHypothesis, TransitionStage } from '../model/stateTransitions';
import { ElChip } from './ElementChip';
import { HypothesisBadge } from './TransitionPath';

/** 葉・成立条件・T の下にあるか（ハイライト用） */
const under = (leaf: string, id?: string) => !!id && (leaf === id || leaf.startsWith(`${id}.`));

function LeafLine({ g, id, onOpen, highlight }: { g: ModelGraph; id: string; onOpen: (id: string) => void; highlight?: string }) {
  return (
    <span className={`tt-leaf ${under(id, highlight) ? 'hl' : ''}`}>
      <ElChip g={g} id={id} onOpen={onOpen} />
      <span className="tt-leaf-name">{g.byId.get(id)?.name ?? ''}</span>
    </span>
  );
}

/**
 * 段の並び。段は点線の枠、段と段のあいだに、つながりの区別（葉の依存と重なる・本人の行動を挟む・新しい順序）を出す。
 * span の範囲の段は、変種で置き換えた段として目立たせる。
 */
export function StageRow({
  g,
  m,
  tt,
  stages,
  onOpen,
  highlight,
  span,
  pick,
}: {
  g: ModelGraph;
  m: ModelInput;
  tt: StateTransition;
  stages: TransitionStage[];
  onOpen: (id: string) => void;
  highlight?: string;
  span?: [number, number];
  /** いずれか1つの段で選ぶ葉（仮説の並びで指定したとき） */
  pick?: string;
}) {
  return (
    <div className="tt-stages">
      {stages.map((s, i) => {
        const link = i > 0 ? stageLink(stages[i - 1], s, m.decompNodes) : null;
        const replaced = span && i >= span[0] && i < span[1];
        const leaves = s.mode === 'any' && pick ? s.leaves.filter((l) => l === pick) : s.leaves;
        const prereqs = leaves.flatMap((l) => outsidePrereqs(tt, l, m.decompNodes).map((d) => [l, d] as const));
        return (
          <Fragment key={i}>
            {link && (
              <span
                className={`tt-link lk-${link.kind}`}
                title={link.kind === 'dependsOn' ? link.deps.map(([a, b]) => `${a} は ${b} に依存`).join('\n') : stageLinkLabel[link.kind]}
              >
                <i>→</i>
                <small>{link.kind === 'action' ? `（${link.action}）` : stageLinkLabel[link.kind]}</small>
              </span>
            )}
            {!link && s.action && (
              <span className="tt-link lk-action" title={stageLinkLabel.action}>
                <small>（{s.action}）</small>
                <i>→</i>
              </span>
            )}
            <span className={`tt-stage ${s.mode === 'any' ? 'any' : ''} ${replaced ? 'replaced' : ''}`}>
              <small className="tt-stage-no">
                段 {i + 1}
                {s.mode === 'any' && (pick ? `（いずれか → ${pick}）` : '（いずれか）')}
              </small>
              {leaves.map((l) => (
                <LeafLine key={l} g={g} id={l} onOpen={onOpen} highlight={highlight} />
              ))}
              {prereqs.length > 0 && !(s.mode === 'any' && s.note && !pick) && (
                <small className="tt-prereq" title="葉の依存（dependsOn）のうち、この状態の遷移の段に出てこないもの">
                  外の前提：{prereqs.map(([l, d]) => `${l}←${d}`).join('、')}
                </small>
              )}
              {s.note && !pick && <small className="tt-stage-note">{s.note}</small>}
            </span>
          </Fragment>
        );
      })}
    </div>
  );
}

/** 状態の遷移の種類の札 */
export function KindBadge({ m, tt }: { m: ModelInput; tt: StateTransition }) {
  const k = m.stateTransitionKinds.find((x) => x.id === tt.kind);
  return (
    <span className={`tt-kind tk-${tt.kind}`} title={k?.description}>
      {k?.name ?? tt.kind}
    </span>
  );
}

/** 状態の遷移の中身：T の並び・段の並び・変種・逆流・支える感情の遷移 */
export function StateTransitionBody({ g, m, tt, onOpen, highlight }: { g: ModelGraph; m: ModelInput; tt: StateTransition; onOpen: (id: string) => void; highlight?: string }) {
  const hs = hypothesesUsing(m.transitionHypotheses, tt.id);
  const byTp = [...new Set(hs.map((h) => h.transition))].map((tp) => ({ tp, hs: hs.filter((h) => h.transition === tp) }));
  return (
    <div className="tt-body">
      <p className="tp-what">{tt.what}</p>
      {tt.stages.length > 0 && (
        <div className="tt-seq">
          <div className="tt-seq-head">
            <b className="small">段の並び</b>
            <span className="tt-tpath">{statePath(tt.stages).join(' → ')}</span>
          </div>
          <StageRow g={g} m={m} tt={tt} stages={tt.stages} onOpen={onOpen} highlight={highlight} />
        </div>
      )}
      {(tt.variants ?? []).map((v) => {
        const stages = effectiveStages(tt, v.key);
        return (
          <div key={v.key} className="tt-seq variant">
            <div className="tt-seq-head">
              <b className="small">変種「{v.name}」</b>
              <span className="tt-tpath">{statePath(stages).join(' → ')}</span>
              {v.replaces && <span className="muted small">段 {v.replaces[0] + 1}{v.replaces[1] - v.replaces[0] > 1 ? `〜${v.replaces[1]}` : ''} を置き換え</span>}
              {v.note && <span className="muted small">{v.note}</span>}
            </div>
            <StageRow g={g} m={m} tt={tt} stages={stages} onOpen={onOpen} highlight={highlight} span={v.replaces ? variantSpan(v) : undefined} />
          </div>
        );
      })}
      {tt.note && (
        <p className="small tt-note">
          <b>注記：</b>
          {tt.note}
        </p>
      )}
      <div className="tt-meta">
        <div>
          <b className="small">支える感情の遷移</b>
          {byTp.length === 0 ? (
            <p className="muted small">なし</p>
          ) : (
            <ul className="tt-supports">
              {byTp.map(({ tp, hs: list }) => (
                <li key={tp}>
                  <ElChip g={g} id={tp} onOpen={onOpen} />
                  <span className="small">{g.byId.get(tp)?.name}</span>
                  {list.some((h) => h.label) && <span className="muted small">（仮説 {list.map((h) => h.label).join('・')}）</span>}
                </li>
              ))}
            </ul>
          )}
        </div>
        <div>
          <b className="small">崩れると起きる逆流</b>
          {tt.backflows.length === 0 ? (
            <p className="muted small">なし（逆流は置いていない）</p>
          ) : (
            <ul className="tt-backflows">
              {tt.backflows.map((b) => (
                <li key={`${b.exit}-${b.variant ?? ''}`}>
                  <ElChip g={g} id={b.exit} onOpen={onOpen} />
                  <span className="small">{g.byId.get(b.exit)?.name}</span>
                  {b.variant && <span className="tt-vtag">変種「{variantOf(tt, b.variant)?.name ?? b.variant}」</span>}
                  <span className="tt-breaks">
                    <span className="muted small">崩れる：</span>
                    {b.breaks.map((x) => (
                      <ElChip key={x} g={g} id={x} onOpen={onOpen} />
                    ))}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}

/** 状態の遷移のカード（見出し＋中身）。点線の枠と「仮説」の札 */
export function StateTransitionCard({ g, m, tt, onOpen, highlight }: { g: ModelGraph; m: ModelInput; tt: StateTransition; onOpen: (id: string) => void; highlight?: string }) {
  return (
    <div className="tt-card" id={`tt-${tt.id}`}>
      <div className="tp-item-head">
        <ElChip g={g} id={tt.id} onOpen={onOpen} />
        <b>{tt.name}</b>
        <KindBadge m={m} tt={tt} />
        <HypothesisBadge />
      </div>
      <StateTransitionBody g={g} m={m} tt={tt} onOpen={onOpen} highlight={highlight} />
    </div>
  );
}

/** 仮説の並び（TT-1 → TT-3 → TT-4 など）。変種・選んだ葉・誰の側かを添える */
export function HypothesisChain({ g, m, h, onOpen }: { g: ModelGraph; m: ModelInput; h: TransitionHypothesis; onOpen: (id: string) => void }) {
  return (
    <span className="tt-chain">
      {h.label && <b className="tt-hlabel">{hypothesisLabel(h)}</b>}
      {h.steps.map((s, i) => {
        const tt = m.stateTransitions.find((x) => x.id === s.tt);
        const v = tt ? variantOf(tt, s.variant) : undefined;
        return (
          <Fragment key={i}>
            {i > 0 && <i className="tp-arrow">→</i>}
            <span className="tt-step" title={tt?.name}>
              {s.who && <small className="tp-who">{s.who}の</small>}
              <ElChip g={g} id={s.tt} onOpen={onOpen} />
              {v && <span className="tt-vtag">{v.name}</span>}
              {s.pick && (
                <span className="tt-pick">
                  <ElChip g={g} id={s.pick} onOpen={onOpen} />
                </span>
              )}
            </span>
          </Fragment>
        );
      })}
    </span>
  );
}

/** 仮説を1つ、TT ごとの段の並びまで開いて見せる */
export function HypothesisDetail({ g, m, h, onOpen }: { g: ModelGraph; m: ModelInput; h: TransitionHypothesis; onOpen: (id: string) => void }) {
  return (
    <div className="tt-hyp">
      <div className="tt-hyp-head">
        <HypothesisChain g={g} m={m} h={h} onOpen={onOpen} />
      </div>
      {h.note && <p className="small tt-note">{h.note}</p>}
      <ol className="tt-hyp-steps">
        {h.steps.map((s, i) => {
          const tt = m.stateTransitions.find((x) => x.id === s.tt)!;
          const v = variantOf(tt, s.variant);
          const stages = effectiveStages(tt, s.variant);
          return (
            <li key={i}>
              <div className="tt-seq-head">
                {s.who && <small className="tp-who">{s.who}の</small>}
                <ElChip g={g} id={tt.id} onOpen={onOpen} />
                <b className="small">{tt.name}</b>
                <KindBadge m={m} tt={tt} />
                {v && <span className="tt-vtag">変種「{v.name}」</span>}
                <span className="tt-tpath">{statePath(stages).join(' → ')}</span>
              </div>
              <StageRow g={g} m={m} tt={tt} stages={stages} onOpen={onOpen} span={v?.replaces ? variantSpan(v) : undefined} pick={s.pick} />
            </li>
          );
        })}
      </ol>
    </div>
  );
}
