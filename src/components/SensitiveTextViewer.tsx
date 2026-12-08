import { useCallback, useRef } from 'react';
import type { Segment } from '../lib/segment';
import { TYPE_META } from '../lib/typeMeta';
import { TypeIcon } from './TypeIcon';

export interface TextSelection {
  start: number;
  end: number;
  text: string;
}

function offsetFromPoint(root: HTMLElement, node: Node, offset: number): number {
  let total = 0;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null);
  let current = walker.nextNode();
  while (current) {
    if (current === node) return total + offset;
    total += (current.textContent || '').length;
    current = walker.nextNode();
  }
  return -1;
}

export function SensitiveTextViewer({
  text,
  segments,
  activeMarkIds,
  onSegmentClick,
  onSelection
}: {
  text: string;
  segments: Segment[];
  activeMarkIds: Set<string>;
  onSegmentClick: (markIds: string[]) => void;
  onSelection: (sel: TextSelection | null) => void;
}) {
  const rootRef = useRef<HTMLDivElement>(null);

  const handleMouseUp = useCallback(() => {
    const root = rootRef.current;
    const selection = window.getSelection();
    if (!root || !selection || selection.rangeCount === 0 || selection.isCollapsed) {
      onSelection(null);
      return;
    }
    const range = selection.getRangeAt(0);
    if (!root.contains(range.commonAncestorContainer)) return;
    const start = offsetFromPoint(root, range.startContainer, range.startOffset);
    const end = offsetFromPoint(root, range.endContainer, range.endOffset);
    if (start < 0 || end < 0 || start >= end) {
      onSelection(null);
      return;
    }
    onSelection({ start, end, text: text.slice(start, end) });
  }, [onSelection, text]);

  const nodes: JSX.Element[] = [];
  let cursor = 0;
  segments.forEach((seg, idx) => {
    if (seg.start > cursor) {
      nodes.push(<span key={'t' + idx}>{text.slice(cursor, seg.start)}</span>);
    }
    const meta = TYPE_META[seg.type];
    const disposed = seg.status === 'disposed';
    const active = seg.markIds.some((id) => activeMarkIds.has(id));
    nodes.push(
      <span
        key={'s' + idx}
        className={'mark-segment' + (disposed ? ' mark-segment--disposed' : '') + (active ? ' mark-segment--active' : '')}
        data-testid="mark-segment"
        data-mark-ids={seg.markIds.join(' ')}
        data-mark-type={seg.type}
        data-mark-status={seg.status}
        style={{
          backgroundColor: meta.bg,
          borderBottom: '2px solid ' + meta.border,
          color: meta.fg,
          opacity: disposed ? 0.55 : 1
        }}
        title={seg.markIds.length > 1 ? '重叠片段，包含 ' + seg.markIds.length + ' 条标记' : undefined}
        onClick={() => onSegmentClick(seg.markIds)}
      >
        <TypeIcon type={seg.type} size={13} />
        {seg.text}
        {disposed && <span className="disposed-badge">已处置</span>}
      </span>
    );
    cursor = seg.end;
  });
  if (cursor < text.length) {
    nodes.push(<span key="tail">{text.slice(cursor)}</span>);
  }

  if (!text) {
    return (
      <div className="text-viewer" data-testid="text-viewer">
        <p className="empty-hint">转写全文为空，暂无内容可标注。</p>
      </div>
    );
  }

  return (
    <div
      className="text-viewer"
      data-testid="text-viewer"
      ref={rootRef}
      onMouseUp={handleMouseUp}
    >
      <pre className="transcript-paper">{nodes}</pre>
    </div>
  );
}
