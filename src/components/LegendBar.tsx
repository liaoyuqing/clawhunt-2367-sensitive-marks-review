import { TYPE_META, TYPE_ORDER } from '../lib/typeMeta';
import type { MarkType } from '../types';
import { TypeIcon } from './TypeIcon';

export function LegendBar({
  activeType,
  onToggleType
}: {
  activeType: MarkType | null;
  onToggleType: (t: MarkType) => void;
}) {
  return (
    <div className="legend-bar" data-testid="legend-bar">
      <span className="legend-title">图例</span>
      {TYPE_ORDER.map((t) => {
        const meta = TYPE_META[t];
        const active = activeType === t;
        return (
          <button
            key={t}
            type="button"
            className={'legend-item' + (active ? ' legend-item--active' : '')}
            data-testid="legend-item"
            data-type={t}
            aria-pressed={active}
            onClick={() => onToggleType(t)}
            style={{ borderColor: meta.border, background: meta.bg, color: meta.fg }}
            title={'点击只看「' + meta.label + '」，再点取消'}
          >
            <span className="legend-swatch" style={{ background: meta.bg, borderColor: meta.border }}>
              <TypeIcon type={t} size={13} />
            </span>
            <span className="legend-label">{meta.label}</span>
          </button>
        );
      })}
    </div>
  );
}
