// 附录 H：自包含最小复现（无 import、无第三方依赖）
// 编译：npx tsc --noEmit --strict docs/checks/ac-min-repro.ts
// 运行：node docs/checks/ac-min-repro.ts

// ---- 与 src/types.ts 同形的标记类型（字段全集） ----
export type MarkType = 'pii' | 'commercial' | 'brand' | 'other';
export type MarkStatus = 'pending' | 'kept' | 'deleted' | 'need_license';
export interface Mark {
  id: string;
  start: number;
  end: number;
  type: MarkType;
  source: 'rule' | 'model' | 'both' | 'manual';
  reason: string;
  confidence: number;
  status: MarkStatus;
  note: string;
  updated_by: string;
  updated_at: string;
}

// ---- 与 src/lib/typeMeta.ts 同值的四类元数据（底色 + 图标 + 优先级） ----
export const TYPE_META: Record<MarkType, { label: string; bg: string; icon: string }> = {
  pii: { label: '他人信息', bg: '#FEF2F2', icon: '👤' },
  commercial: { label: '未公开商业数据', bg: '#FFF7ED', icon: '💰' },
  brand: { label: '未授权品牌', bg: '#F5F3FF', icon: '🏷️' },
  other: { label: '其他', bg: '#EFF6FF', icon: '⚠️' }
};
export const TYPE_ORDER: MarkType[] = ['pii', 'commercial', 'brand', 'other'];
export const TYPE_PRIORITY: Record<MarkType, number> = { pii: 0, commercial: 1, brand: 2, other: 3 };

export interface Segment {
  start: number;
  end: number;
  text: string;
  type: MarkType;
  markIds: string[];
  types: MarkType[];
  status: 'pending' | 'disposed';
}

export function noteValid(note: string): boolean {
  return note.trim().length >= 5;
}

export function canOverrideToKeep(mark: Mark, isSupervisor: boolean): boolean {
  return isSupervisor && mark.status === 'need_license';
}

export function normalizeMarks(text: string, marks: Mark[]): Mark[] {
  const len = text.length;
  const byId = new Set<string>();
  const byRange = new Set<string>();
  const out: Mark[] = [];
  for (const m of marks) {
    const start = Math.max(0, Math.min(m.start, len));
    const end = Math.max(0, Math.min(m.end, len));
    if (start >= end) continue;
    if (byId.has(m.id) || byRange.has(start + '-' + end)) continue;
    byId.add(m.id);
    byRange.add(start + '-' + end);
    out.push({ ...m, start, end });
  }
  return out;
}

// 与 src/lib/segment.ts 的 buildSegments 逐行同逻辑的最小实现
export function buildSegments(text: string, marks: Mark[]): Segment[] {
  if (!text) return [];
  const valid = normalizeMarks(text, marks);
  if (!valid.length) return [];
  const points = new Set<number>();
  for (const m of valid) { points.add(m.start); points.add(m.end); }
  const sorted = Array.from(points).sort((a, b) => a - b);
  const segments: Segment[] = [];
  for (let i = 0; i < sorted.length - 1; i++) {
    const start = sorted[i];
    const end = sorted[i + 1];
    if (start >= end) continue;
    const hits = valid.filter((m) => m.start <= start && m.end >= end);
    if (!hits.length) continue;
    let winner = hits[0];
    for (const h of hits) { if (TYPE_PRIORITY[h.type] < TYPE_PRIORITY[winner.type]) winner = h; }
    const disposed = hits.every((h) => h.status === 'kept' || h.status === 'deleted');
    segments.push({
      start, end, text: text.slice(start, end), type: winner.type,
      markIds: hits.map((h) => h.id),
      types: Array.from(new Set(hits.map((h) => h.type))),
      status: disposed ? 'disposed' : 'pending'
    });
  }
  return segments;
}

/** 底色与图标都只由片段 type 决定，故两者一一对应；已处置的降为 faded。 */
export function renderStyle(seg: Segment) {
  const meta = TYPE_META[seg.type];
  return { backgroundColor: meta.bg, icon: meta.icon, faded: seg.status === 'disposed' };
}

export function pendingSeq(marks: Mark[]): string[] {
  return marks
    .slice()
    .sort((a, b) => {
      const pr = TYPE_PRIORITY[a.type] - TYPE_PRIORITY[b.type];
      return pr !== 0 ? pr : a.start - b.start;
    })
    .filter((m) => m.status === 'pending')
    .map((m) => m.id);
}

export function nextPendingIndex(curIdx: number, length: number, dir: 'next' | 'prev'): number {
  if (length <= 0) return -1;
  if (curIdx < 0) return dir === 'next' ? 0 : -1;
  const target = dir === 'next' ? curIdx + 1 : curIdx - 1;
  return Math.min(Math.max(target, 0), length - 1);
}

// ---- 微型驱动：全过打印 EXIT: 5/5，否则退出码 1 ----
declare const process: { exitCode: number | null };
let passed = 0;
const check = (name: string, body: () => void) => {
  try { body(); passed += 1; console.log('ok ' + name); }
  catch (e) { console.log('FAIL ' + name + ': ' + String(e)); process.exitCode = 1; }
};
const eq = (a: unknown, b: unknown) => {
  if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error('want ' + JSON.stringify(b) + ' got ' + JSON.stringify(a));
};
const mk = (id: string, start: number, end: number, type: MarkType, status: MarkStatus = 'pending'): Mark => ({
  id, start, end, type, source: 'model', reason: 'r', confidence: 0.9, status, note: '', updated_by: 'u', updated_at: ''
});

// H1 四类标记分别取到不同底色与不同图标（图例四项齐全）
check('H1 四类底色与图标两两不同', () => {
  const colors = TYPE_ORDER.map((t) => TYPE_META[t].bg);
  const icons = TYPE_ORDER.map((t) => TYPE_META[t].icon);
  eq([new Set(colors).size, new Set(icons).size], [4, 4]);
  eq(Object.keys(TYPE_META), TYPE_ORDER);
  const seg = buildSegments('甲乙丙丁', [mk('a', 0, 1, 'pii'), mk('b', 1, 2, 'commercial'), mk('c', 2, 3, 'brand'), mk('d', 3, 4, 'other')]);
  eq(seg.map((s) => renderStyle(s).backgroundColor), colors);
});

// H2 同段被多类覆盖：按优先级取色（pii 最高），data-mark-ids 仍含全部 id
check('H2 重叠区间按优先级取色且 markIds 完整', () => {
  const text = '租金 我们内部测算过';
  const seg = buildSegments(text, [mk('m-comm', 0, 6, 'commercial'), mk('m-other', 3, 9, 'other'), mk('m-pii', 3, 5, 'pii')]);
  const overlap = seg.find((s) => s.start === 3 && s.end === 5)!;
  eq(overlap.type, 'pii');
  eq(overlap.markIds.slice().sort(), ['m-comm', 'm-other', 'm-pii']);
  eq(overlap.types.length, 3);
});

// H3 已处置片段不参与高亮取色（faded），仍保留 markIds
check('H3 已处置片段降级但仍带 id', () => {
  const seg = buildSegments('张三的报价', [mk('m-1', 0, 2, 'pii', 'kept'), mk('m-2', 2, 5, 'brand')]);
  eq(seg.map((s) => s.status), ['disposed', 'pending']);
  eq(renderStyle(seg[0]).faded, true);
  eq(renderStyle(seg[1]).faded, false);
});

// H4 保留不填说明（<5 字、纯空格）判定不通过
check('H4 说明不足 5 字判定非法', () => {
  eq([noteValid(''), noteValid('  '), noteValid('四字'), noteValid('已确认可公开')], [false, false, false, true]);
});

// H5 非主管永远看不到 need_license 改保留；J/K 严格 ±1 且到边界停住
check('H5 权限与 J/K 边界', () => {
  const m = mk('m-x', 0, 1, 'commercial', 'need_license');
  eq([canOverrideToKeep(m, false), canOverrideToKeep(m, true)], [false, true]);
  eq([nextPendingIndex(0, 3, 'next'), nextPendingIndex(2, 3, 'next'), nextPendingIndex(0, 3, 'prev'), nextPendingIndex(-1, 3, 'prev')], [1, 2, 0, -1]);
});

console.log('EXIT: ' + passed + '/5 断言通过');