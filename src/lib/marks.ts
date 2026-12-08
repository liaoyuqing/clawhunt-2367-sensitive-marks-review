import type { Mark } from '../types';

/** 说明是否满足「≥ 5 字」。保留与需补授权都走这条校验。 */
export function noteValid(note: string): boolean {
  return note.trim().length >= 5;
}

export function isDisposed(mark: Mark): boolean {
  return mark.status === 'kept' || mark.status === 'deleted';
}

/** 只有 need_license 状态的标记，主管才可执行「改为保留」。 */
export function canOverrideToKeep(mark: Mark, isSupervisor: boolean): boolean {
  return isSupervisor && mark.status === 'need_license';
}

export function pendingMarks(marks: Mark[]): Mark[] {
  return marks.filter((m) => m.status === 'pending').slice().sort((a, b) => a.start - b.start);
}

export function pendingCount(marks: Mark[]): number {
  return marks.filter((m) => m.status === 'pending').length;
}
