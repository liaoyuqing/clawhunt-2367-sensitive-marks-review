import { useEffect, useState } from 'react';
import { TYPE_META, STATUS_LABEL, SOURCE_LABEL } from '../lib/typeMeta';
import { canOverrideToKeep, noteValid } from '../lib/marks';
import type { Mark, DispositionAction } from '../types';
import { TypeIcon } from './TypeIcon';

type Mode = DispositionAction | 'override' | null;

export function DispositionPanel({
  mark,
  isSupervisor,
  busy,
  onApply
}: {
  mark: Mark | null;
  isSupervisor: boolean;
  busy?: boolean;
  onApply: (mark: Mark, action: DispositionAction, note: string) => void;
}) {
  const [mode, setMode] = useState<Mode>(null);
  const [note, setNote] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    setMode(null);
    setNote('');
    setConfirmDelete(false);
  }, [mark?.id]);

  if (!mark) {
    return (
      <div className="disposition-panel" data-testid="disposition-panel">
        <p className="hint">从左侧全文或右侧列表选择一条标记进行处置。</p>
      </div>
    );
  }

  const meta = TYPE_META[mark.type];
  const needNote = mode === 'keep' || mode === 'need_license' || mode === 'override';
  const submitDisabled = busy || !noteValid(note);

  const startMode = (next: Mode) => {
    setMode(next);
    setNote('');
    setConfirmDelete(next === 'delete');
  };

  const submit = () => {
    if (mode === 'delete') {
      setConfirmDelete(true);
      return;
    }
    if (!needNote || submitDisabled) return;
    const action: DispositionAction = mode === 'need_license' ? 'need_license' : 'keep';
    onApply(mark, action, note.trim());
  };

  const confirmDeleteNow = () => {
    onApply(mark, 'delete', '');
    setConfirmDelete(false);
  };

  return (
    <div className="disposition-panel" data-testid="disposition-panel" data-mark-id={mark.id}>
      <div className="dp-head">
        <span className="mark-type-badge" style={{ background: meta.bg, color: meta.fg, borderColor: meta.border }}>
          <TypeIcon type={mark.type} size={12} />
          {meta.label}
        </span>
        <span className={'mark-status mark-status--' + mark.status}>{STATUS_LABEL[mark.status]}</span>
      </div>
      <div className="dp-reason">{mark.reason}</div>
      <div className="dp-sub">
        来源：{SOURCE_LABEL[mark.source]} · 置信度 {(mark.confidence * 100).toFixed(0)}%
      </div>

      <div className="dp-actions">
        <button type="button" className="btn btn-keep" data-testid="act-keep"
          disabled={busy || mark.status === 'kept'}
          onClick={() => startMode('keep')}>保留</button>
        <button type="button" className="btn btn-delete" data-testid="act-delete"
          disabled={busy || mark.status === 'deleted'}
          onClick={() => startMode('delete')}>删除</button>
        <button type="button" className="btn btn-license" data-testid="act-need-license"
          disabled={busy || mark.status === 'need_license'}
          onClick={() => startMode('need_license')}>需补授权</button>
        {canOverrideToKeep(mark, isSupervisor) && (
          <button type="button" className="btn btn-override" data-testid="override-to-keep"
            disabled={busy}
            onClick={() => startMode('override')}>改为保留</button>
        )}
      </div>

      {needNote && (
        <div className="dp-note-box">
          <label className="dp-note-label" htmlFor="disposition-note">
            {mode === 'need_license' ? '补授权说明' : '处置说明'}（至少 5 个字）
          </label>
          <textarea
            id="disposition-note"
            data-testid="disposition-note"
            className="dp-note"
            rows={3}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="请填写处置说明，至少 5 个字"
          />
          {!noteValid(note) && (
            <div className="dp-note-error" data-testid="note-error">请填写至少 5 个字</div>
          )}
          <div className="dp-submit-row">
            <button type="button" className="btn btn-primary" data-testid="disposition-submit"
              disabled={submitDisabled} onClick={submit}>
              {mode === 'override' ? '确认改为保留' : '提交处置'}
            </button>
            <button type="button" className="btn btn-plain" onClick={() => startMode(null)}>取消</button>
          </div>
        </div>
      )}

      {mode === 'delete' && confirmDelete && (
        <div className="dp-confirm" data-testid="delete-confirm">
          <p>确认删除该标记？删除后会从发布内容中移除该片段。</p>
          <div className="dp-submit-row">
            <button type="button" className="btn btn-danger" data-testid="confirm-delete" onClick={confirmDeleteNow}>确认删除</button>
            <button type="button" className="btn btn-plain" onClick={() => setConfirmDelete(false)}>再想想</button>
          </div>
        </div>
      )}
    </div>
  );
}