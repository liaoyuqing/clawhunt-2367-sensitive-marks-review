// 附录 H：自包含最小复现（无 import、无第三方依赖）
// 运行：npx tsc --noEmit ... docs/checks/ac-min-repro.ts（编译）→ node docs/checks/ac-min-repro.ts（执行）
export const TYPE_PRIORITY: Record<string, number> = { pii: 0, commercial: 1, brand: 2, other: 3 };
export type Mark = { id: string; start: number; end: number; type: string; status: string };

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

// 自造微型驱动：3 条断言，全过则打印 EXIT: 3/3，否则非零退出码
declare const process: { exitCode: number | null };
let passed = 0;
const test = (name: string, body: () => void) => {
  try { body(); passed += 1; console.log('ok ' + name); } catch (e) { console.log('FAIL ' + name); process.exitCode = 1; }
};
