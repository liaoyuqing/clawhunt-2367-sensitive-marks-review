import { TYPE_META, STATUS_LABEL, SOURCE_LABEL } from '../lib/typeMeta';
import type { Mark } from '../types';
import { TypeIcon } from './TypeIcon';

export function MarkList({
  marks,
  activeMarkId,
  onSelect
}: {
  marks: Mark[];
  activeMarkId: string | null;
  onSelect: (id: string) => void;
}) {
  if (!marks.length) {
    return <div className="mark-list-empty" data-testid="mark-list-empty">没有符合当前筛选条件的标记</div>;
  }
  return (
    <ul className="mark-list" data-testid="mark-list">
      {marks.map((m, i) => {
        const meta = TYPE_META[m.type];
        const low = m.confidence < 0.6;
        return (
          <li
            key={m.id}
            className={'mark-item' + (m.id === activeMarkId ? ' mark-item--active' : '')}
            data-testid="mark-item"
            data-mark-id={m.id}
            data-mark-status={m.status}
            data-mark-type={m.type}
            data-mark-row={m.id}
            tabIndex={-1}
            onClick={() => onSelect(m.id)}
          >
            <div className="mark-item-head">
              <span className="mark-index">{i + 1}</span>
              <span className="mark-type-badge" style={{ background: meta.bg, color: meta.fg, borderColor: meta.border }}>
                <TypeIcon type={m.type} size={12} />
                {meta.label}
              </span>
              <span className={'mark-status mark-status--' + m.status}>{STATUS_LABEL[m.status]}</span>
            </div>
            <div className="mark-snippet" title={m.reason}>
              「{m.reason}」
            </div>
            <div className="mark-meta">
              <span className={'source-tag source-tag--' + m.source} data-testid="mark-source">
                来源：{SOURCE_LABEL[m.source]}
              </span>
              <span className={'confidence' + (low ? ' confidence--low' : '')} data-testid="mark-confidence">
                置信度 {(m.confidence * 100).toFixed(0)}%
                <span className="confidence-bar">
                  <span className="confidence-fill" style={{ width: Math.round(m.confidence * 100) + '%', background: meta.border }} />
                </span>
                {low && <span className="low-badge">低置信</span>}
              </span>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
