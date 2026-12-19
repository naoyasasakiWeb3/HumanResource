import { Fragment } from 'react';
import type { ModelGraph } from '../analysis/graph';
import {
  type EmotionTransition,
  type TransitionRelation,
  type TransitionStep,
  transitionExternalRefs,
  transitionRelationKindLabel,
} from '../model/transitions';
import { ElChip } from './ElementChip';

/** 仮説であることの札（既存の暫定の見せ方：点線の枠） */
export function HypothesisBadge() {
  return (
    <span className="mk-badge mk-provisional" title="仮説（暫定）。ループ・シミュレーション・S と T の定義には反映していない">
      仮説
    </span>
  );
}

function Step({ g, step, onOpen, highlight }: { g: ModelGraph; step: TransitionStep; onOpen: (id: string) => void; highlight?: string }) {
  if (step.kind === 'scene') {
    return (
      <span className={`tp-step scene ${step.scenes.some((x) => x === highlight) ? 'hl' : ''}`}>
        {step.who && <small className="tp-who">{step.who}の</small>}
        {step.scenes.map((id, k) => (
          <Fragment key={id}>
            {k > 0 && <span className="tp-dot">・</span>}
            <ElChip g={g} id={id} onOpen={onOpen} />
          </Fragment>
        ))}
      </span>
    );
  }
  if (step.kind === 'node') {
    const e = g.byId.get(step.node);
    return (
      <span className={`tp-step node ${highlight === step.node ? 'hl' : ''}`} title={`ループ図の既存の節：${e?.name ?? step.node}`}>
        <ElChip g={g} id={step.node} onOpen={onOpen} />
        <span className="tp-node-name">{step.label ?? e?.name ?? step.node}</span>
      </span>
    );
  }
  return (
    <span className="tp-step outcome" title="結果のラベル（モデルに節が無い経由点・行き先。新しい節は作っていない）">
      {step.label}
    </span>
  );
}

/** 道筋（S1 → S7 → S8 など）。S とループ図の節は「辿る」で開ける */
export function TransitionPath({ g, t, onOpen, highlight }: { g: ModelGraph; t: EmotionTransition; onOpen: (id: string) => void; highlight?: string }) {
  const tag = (cls: string, label: string, ids: string[] | undefined) =>
    ids?.length ? (
      <span className={`tp-tag ${cls}`}>
        {label}
        {ids.map((id) => (
          <ElChip key={id} g={g} id={id} onOpen={onOpen} />
        ))}
      </span>
    ) : null;
  return (
    <span className="tp-path">
      {t.path.map((step, i) => (
        <Fragment key={i}>
          {i > 0 && <i className="tp-arrow">→</i>}
          <Step g={g} step={step} onOpen={onOpen} highlight={highlight} />
        </Fragment>
      ))}
      {tag('release', '降ろす', t.release)}
      {tag('keep', '続く', t.keeps)}
      {tag('lose', '失う', t.loses)}
      {t.crossPerson && <span className="tp-tag cross">人をまたぐ</span>}
    </span>
  );
}

/** 既存要素との関係（関係する ID と、それがどういう関係か） */
export function TransitionRelations({ g, relations, onOpen }: { g: ModelGraph; relations: TransitionRelation[]; onOpen: (id: string) => void }) {
  if (relations.length === 0) return null;
  return (
    <ul className="tp-rels">
      {relations.map((r, i) => {
        const ext = r.ref in transitionExternalRefs ? transitionExternalRefs[r.ref as keyof typeof transitionExternalRefs] : null;
        return (
          <li key={i}>
            <span className="tp-rel-ref">
              {ext ? (
                <span className="xchip missing" title={ext.where}>
                  {ext.name}
                </span>
              ) : (
                <ElChip g={g} id={r.ref} onOpen={onOpen} />
              )}
            </span>
            <span className={`tp-rel-kind rk-${r.kind}`}>{transitionRelationKindLabel[r.kind]}</span>
            <span className="tp-rel-note">{r.note}</span>
          </li>
        );
      })}
    </ul>
  );
}
