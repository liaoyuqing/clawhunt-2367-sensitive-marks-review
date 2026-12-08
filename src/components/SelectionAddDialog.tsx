import { useEffect, useState } from 'react';
import { TYPE_META, TYPE_ORDER } from '../lib/typeMeta';
import { noteValid } from '../lib/marks';
import type { MarkType } from '../types';
import { TypeIcon } from './TypeIcon';

const MAX_LEN = 200;

export interface SelectionInput {
  start: number;
  end: number;
  text: string;
}

export function SelectionAddDialog({
  open,
  selection,
  onCancel,
  onSubmit,
  error
}: {
  open: boolean;
  selection: SelectionInput | null;
  onCancel: () => void;
  onSubmit: (payload: { type: MarkType; reason: string }) => void;
  error?: string | null;
}) {
  const [type, setType] = useState<MarkType>('pii');
  const [reason, setReason] = useState('');

  useEffect(() => {
    if (open) {
      setType('pii');
      setReason('');
    }
  }, [open]);

  if (!open || !selection) return null;

  const truncated = selection.text.length > MAX_LEN;
  const shown = truncated ? selection.text.slice(0, MAX_LEN) : selection.text;
  const submitDisabled = !noteValid(reason);

  return (
    <div className="dialog-mask" data-testid="selection-add-dialog">
      <div className="dialog" role="dialog" aria-modal="true">
        <h3 className="dialog-title">新增敏感标记</h3>
        <div className="dialog-section">
          <span className="dialog-label">选中片段</span>
          <div className="dialog-selection" data-testid="selection-preview">
            「{shown}」
            {truncated && (
              <span className="truncate-hint" data-testid="selection-truncated">
                （选中 {selection.text.length} 字，已截取前 {MAX_LEN} 字）
              </span>
            )}
          </div>
        </div>
        <div className="dialog-section">
          <span className="dialog-label">敏感类型</span>
          <div className="type-picker">
            {TYPE_ORDER.map((t) => (
              <label key={t} className={'type-option' + (type === t ? ' type-option--active' : '')} data-type={t}>
                <input type="radio" name="add-type" checked={type === t} onChange={() => setType(t)} />
                <span className="type-swatch" style={{ background: TYPE_META[t].bg, borderColor: TYPE_META[t].border }}>
                  <TypeIcon type={t} size={12} />
                </span>
                {TYPE_META[t].label}
              </label>
            ))}
          </div>
        </div>
        <div className="dialog-section">
          <span className="dialog-label">标记理由（至少 5 个字）</span>
          <textarea
            className="dialog-reason"
            data-testid="add-reason"
            rows={3}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="说明为什么要把这段文字标为敏感"
          />
        </div>
        {error && <div className="dialog-error" data-testid="add-error">{error}</div>}
        <div className="dialog-actions">
          <button type="button" className="btn btn-primary" data-testid="add-submit"
            disabled={submitDisabled} onClick={() => onSubmit({ type, reason: reason.trim() })}>新增标记</button>
          <button type="button" className="btn btn-plain" onClick={onCancel}>取消</button>
        </div>
      </div>
    </div>
  );
}
