import type { Mark, MarkType } from '../types';
import { TYPE_PRIORITY } from './typeMeta';

export interface Segment {
  start: number;
  end: number;
  text: string;
  /** 命中该片段的最高优先级类型，用于取色与图标。 */
  type: MarkType;
  /** 覆盖该片段的全部标记 id（跨类型重叠时会有多条）。 */
  markIds: string[];
  /** 覆盖该片段的全部类型（去重）。 */
  types: MarkType[];
  /** 全部覆盖标记均已处置时标记为 disposed。 */
  status: 'pending' | 'disposed';
}

/**
 * 裁剪脏数据：start/end 越界按 [0, len] 截断，start>=end 丢弃，
 * 重复 id 与完全重复区间去重，不抛错导致整页白屏。
 */
export function normalizeMarks(text: string, marks: Mark[]): Mark[] {
  const len = text.length;
  const byId = new Set<string>();
  const byRange = new Set<string>();
  const out: Mark[] = [];
  for (const m of marks) {
    if (!m || typeof m.start !== 'number' || typeof m.end !== 'number') continue;
    const start = Math.max(0, Math.min(m.start, len));
    const end = Math.max(0, Math.min(m.end, len));
    if (start >= end) continue;
    if (byId.has(m.id)) continue;
    const rangeKey = start + '-' + end;
    if (byRange.has(rangeKey)) continue;
    byId.add(m.id);
    byRange.add(rangeKey);
    out.push({ ...m, start, end });
  }
  return out;
}

/**
 * 纯函数：把命中区间求并集切分为不重叠片段。
 * 同一片段被多个标记命中时按类型优先级取最高优先级颜色，
 * markIds 汇总全部 id。不含任何标记的区间不产生片段。
 */
export function buildSegments(text: string, marks: Mark[]): Segment[] {
  if (!text) return [];
  const valid = normalizeMarks(text, marks);
  if (!valid.length) return [];

  const points = new Set<number>();
  for (const m of valid) {
    points.add(m.start);
    points.add(m.end);
  }
  const sorted = Array.from(points).sort((a, b) => a - b);

  const segments: Segment[] = [];
  for (let i = 0; i < sorted.length - 1; i++) {
    const start = sorted[i];
    const end = sorted[i + 1];
    if (start >= end) continue;
    const hits = valid.filter((m) => m.start <= start && m.end >= end);
    if (!hits.length) continue;
    let winner = hits[0];
    for (const h of hits) {
      if (TYPE_PRIORITY[h.type] < TYPE_PRIORITY[winner.type]) winner = h;
    }
    const disposed = hits.every((h) => h.status === 'kept' || h.status === 'deleted');
    segments.push({
      start,
      end,
      text: text.slice(start, end),
      type: winner.type,
      markIds: hits.map((h) => h.id),
      types: Array.from(new Set(hits.map((h) => h.type))),
      status: disposed ? 'disposed' : 'pending'
    });
  }
  return segments;
}
