import { useEffect, useRef } from 'react';

export interface NavApi {
  statuses: Array<{ id: string; status: string }>;
  onSelect: (id: string) => void;
  getCurrentId: () => string | null;
  onLoop?: (dir: 'start' | 'end') => void;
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
 * 在待处置标记之间移动：J=下一条，K=上一条。
 * 到边界时循环回首/尾，并通过 onLoop 通知（toast）。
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
      let nextIdx: number;
      if (key === 'j' || key === 'J') {
        if (curIdx === -1) nextIdx = 0;
        else if (curIdx === pending.length - 1) {
          nextIdx = 0;
          current.onLoop && current.onLoop('start');
        } else nextIdx = curIdx + 1;
      } else {
        if (curIdx === -1) nextIdx = pending.length - 1;
        else if (curIdx === 0) {
          nextIdx = pending.length - 1;
          current.onLoop && current.onLoop('end');
        } else nextIdx = curIdx - 1;
      }
      current.onSelect(pending[nextIdx].id);
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [enabled]);
}
