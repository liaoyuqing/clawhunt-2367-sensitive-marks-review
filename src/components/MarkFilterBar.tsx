import { TYPE_META, TYPE_ORDER, STATUS_LABEL } from '../lib/typeMeta';
import type { MarkType, MarkStatus } from '../types';

export interface FilterState {
  types: MarkType[];
  statuses: MarkStatus[];
  onlyPending: boolean;
}

const ALL_STATUS: MarkStatus[] = ['pending', 'kept', 'deleted', 'need_license'];

export function MarkFilterBar({
  filter,
  onChange
}: {
  filter: FilterState;
  onChange: (next: FilterState) => void;
}) {
  const toggleType = (t: MarkType) => {
    const has = filter.types.includes(t);
    const types = has ? filter.types.filter((x) => x !== t) : [...filter.types, t];
    onChange({ ...filter, types });
  };
  const toggleStatus = (s: MarkStatus) => {
    const has = filter.statuses.includes(s);
    const statuses = has ? filter.statuses.filter((x) => x !== s) : [...filter.statuses, s];
    onChange({ ...filter, statuses });
  };
  return (
    <div className="filter-bar" data-testid="mark-filter-bar">
      <div className="filter-row">
        <span className="filter-label">类型</span>
        {TYPE_ORDER.map((t) => (
          <label key={t} className="filter-chip" data-testid="filter-type" data-type={t}>
            <input type="checkbox" checked={filter.types.includes(t)} onChange={() => toggleType(t)} />
            <span className="chip-dot" style={{ background: TYPE_META[t].border }} />
            {TYPE_META[t].label}
          </label>
        ))}
      </div>
      <div className="filter-row">
        <span className="filter-label">处置状态</span>
        {ALL_STATUS.map((s) => (
          <label key={s} className="filter-chip" data-testid="filter-status" data-status={s}>
            <input type="checkbox" checked={filter.statuses.includes(s)} onChange={() => toggleStatus(s)} />
            {STATUS_LABEL[s]}
          </label>
        ))}
        <label className="filter-chip filter-chip--switch" data-testid="filter-only-pending">
          <input
            type="checkbox"
            checked={filter.onlyPending}
            onChange={(e) => onChange({ ...filter, onlyPending: e.target.checked })}
          />
          只看待处置
        </label>
      </div>
    </div>
  );
}
