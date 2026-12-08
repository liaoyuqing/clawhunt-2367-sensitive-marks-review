import { useEffect, useRef } from 'react';

export interface NavApi {
  statuses: Array<{ id: string; status: string }>;
  onSelect: (id: string) => void;
  getCurrentId: () => string | null;
}

/** 焦点是否在可编辑控件内：输入框、文本域、contenteditable 时不响应快捷键。 */
export function isEditableTarget(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null;
  if (!el || !el.tagName) return false;
  const tag = el.tagName.toLowerCase();
  if (tag === 'input' || tag === 'textarea' || tag === 'select') return true;
  if (el.isContentEditable) return true;
  return false;
}

/**
 * 计算目标下标：只在待处置序列内线性移动，到首/末条即停住，不回绕。
 * 未选中任何条目时，J 落首条；K 不动（保持未选中，返回 -1）。
 */
export function nextPendingIndex(curIdx: number, length: number, dir: 'next' | 'prev'): number {
  if (length <= 0) return -1;
  if (curIdx < 0) return dir === 'next' ? 0 : -1;
  const target = dir === 'next' ? curIdx + 1 : curIdx - 1;
  return Math.min(Math.max(target, 0), length - 1);
}

/**
 * 在待处置标记之间移动：J=下一条，K=上一条。
 * 到首条/末条即停住：目标下标被夹在 [0, length-1]，不循环、不提示、不改变选中项；未选中时 K 不动。
 * 输入框/文本域/contenteditable 聚焦时不响应。卸载时移除监听。
 */
export function useMarkNavigation(api: NavApi, enabled = true): void {
  const ref = useRef(api);
  ref.current = api;

  useEffect(() => {
    if (!enabled) return;
    const handler = (e: KeyboardEvent) => {
      const key = e.key;
      if (key !== 'j' && key !== 'J' && key !== 'k' && key !== 'K') return;
      if (isEditableTarget(e.target)) return;
      const current = ref.current;
      const pending = current.statuses.filter((s) => s.status === 'pending');
      if (!pending.length) return;
      const curId = current.getCurrentId();
      const curIdx = pending.findIndex((p) => p.id === curId);
      const targetIdx = nextPendingIndex(curIdx, pending.length, key === 'j' || key === 'J' ? 'next' : 'prev');
      if (targetIdx < 0 || targetIdx === curIdx) return;
      current.onSelect(pending[targetIdx].id);
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [enabled]);
}