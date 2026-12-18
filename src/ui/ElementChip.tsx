import type { ModelGraph } from '../analysis/graph';
import { markLabel, MARK_KINDS, type StatusMark } from '../analysis/status';

/** 要素の ID のチップ。押すと「辿る」でその要素を開く */
export function ElChip({ g, id, onOpen, withName = false }: { g: ModelGraph; id: string; onOpen: (id: string) => void; withName?: boolean }) {
  const e = g.byId.get(id);
  if (!e) return <span className="xchip missing">{id}</span>;
  return (
    <button className={`xchip ly-${e.layer}`} title={`${e.code} ${e.name}`} onClick={() => onOpen(id)}>
      {e.code}
      {withName && <span className="xchip-name">{e.name}</span>}
    </button>
  );
}

/** 本体の状態の印（保留・暫定・仮置き・未決・未着手） */
export function MarkBadges({ marks }: { marks: StatusMark[] | undefined }) {
  const own = (marks ?? []).filter((x) => x.via !== 'issue');
  const kinds = MARK_KINDS.filter((k) => own.some((x) => x.kind === k));
  if (kinds.length === 0) return null;
  return (
    <>
      {kinds.map((k) => (
        <span
          key={k}
          className={`mk-badge mk-${k}`}
          title={own
            .filter((x) => x.kind === k)
            .map((x) => `【${x.source}】${x.snippet}`)
            .join('\n')}
        >
          {markLabel[k]}
        </span>
      ))}
    </>
  );
}
