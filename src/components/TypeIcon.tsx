import { UserIcon, ChartBarIcon, TagIcon, InfoCircleIcon } from 'tdesign-icons-react';
import type { MarkType } from '../types';

const MAP: Record<MarkType, typeof UserIcon> = {
  pii: UserIcon,
  commercial: ChartBarIcon,
  brand: TagIcon,
  other: InfoCircleIcon
};

/** 每类标记的专属图标；外层 span 带 data-icon=<type> 供测试与截图断言。 */
export function TypeIcon({ type, size = 14 }: { type: MarkType; size?: number }) {
  const C = MAP[type];
  return (
    <span data-icon={type} className={`type-icon type-icon-${type}`} aria-hidden="true">
      <C size={`${size}px`} />
    </span>
  );
}
