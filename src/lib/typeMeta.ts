import type { MarkType, MarkStatus, MarkSource } from '../types';

export interface TypeMeta {
  label: string;
  bg: string;
  border: string;
  fg: string;
}

/** 四类标记的底色/边框/前景色；同时用于图例与高亮渲染。 */
export const TYPE_META: Record<MarkType, TypeMeta> = {
  pii: { label: '他人信息', bg: '#FEF2F2', border: '#DC2626', fg: '#B91C1C' },
  commercial: { label: '未公开商业数据', bg: '#FFF7ED', border: '#EA580C', fg: '#C2410C' },
  brand: { label: '未授权品牌', bg: '#F5F3FF', border: '#7C3AED', fg: '#6D28D9' },
  other: { label: '其他', bg: '#EFF6FF', border: '#2563EB', fg: '#1D4ED8' }
};

export const TYPE_ORDER: MarkType[] = ['pii', 'commercial', 'brand', 'other'];

export const TYPE_PRIORITY: Record<MarkType, number> = {
  pii: 0,
  commercial: 1,
  brand: 2,
  other: 3
};

export const STATUS_LABEL: Record<MarkStatus, string> = {
  pending: '待处置',
  kept: '保留',
  deleted: '删除',
  need_license: '需补授权'
};

export const SOURCE_LABEL: Record<MarkSource, string> = {
  rule: '规则',
  model: '模型',
  both: '两者',
  manual: '人工'
};
