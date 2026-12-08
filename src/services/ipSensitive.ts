import type { Mark, Permissions, Transcript, DispositionAction } from '../types';
import { createMockTranscript } from '../mock/sensitive';

/**
 * 接口桩（mock 后端）。真实后端契约为：
 *   GET   /api/ip/projects/{id}/transcript  -> { project_id, text, marks }
 *   PATCH /api/ip/marks/{markId}            -> { mark }
 *   POST  /api/ip/marks                     -> { mark }
 *   GET   /api/iam/me/permissions           -> { permissions: [] }
 * 本文件用内存 store 实现同一契约，便于无后端演示与测试。
 */

export class ApiError extends Error {
  code: string;
  status: number;
  constructor(code: string, status: number, message: string) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
    this.status = status;
  }
}

const OVERRIDE_PERMISSION = 'ip.sensitive.override_license';

interface StoreState {
  transcript: Transcript;
  seq: number;
}

let store: StoreState | null = null;

function ensureStore(projectId: string): StoreState {
  if (!store) {
    const t = createMockTranscript(projectId);
    store = { transcript: t, seq: t.marks.length };
  }
  return store;
}

/** 测试用：重置内存后端到初始 mock 数据。 */
export function __resetMock(): void {
  store = null;
}

function clone<T>(v: T): T {
  return JSON.parse(JSON.stringify(v)) as T;
}

export async function getTranscript(projectId: string): Promise<Transcript> {
  const s = ensureStore(projectId);
  return clone(s.transcript);
}

export async function getPermissions(role: 'supervisor' | 'staff'): Promise<Permissions> {
  return {
    permissions: role === 'supervisor' ? [OVERRIDE_PERMISSION] : []
  };
}

export function isSupervisor(perms: Permissions): boolean {
  return perms.permissions.includes(OVERRIDE_PERMISSION);
}

export interface UpdateMarkInput {
  action: DispositionAction;
  note?: string;
}

/**
 * 处置单条标记。保留/需补授权要求说明 ≥ 5 字；need_license 改为保留要求主管权限。
 * 权限不足返回 403 OVERRIDE_FORBIDDEN；说明太短返回 422 NOTE_TOO_SHORT。
 */
export async function updateMark(
  projectId: string,
  markId: string,
  input: UpdateMarkInput,
  perms: Permissions
): Promise<Mark> {
  const s = ensureStore(projectId);
  const mark = s.transcript.marks.find((m) => m.id === markId);
  if (!mark) throw new ApiError('MARK_NOT_FOUND', 404, '标记不存在');

  const note = (input.note || '').trim();
  const fromNeedLicense = mark.status === 'need_license';
  const action = input.action;

  // need_license -> keep 仅主管可执行，其余人一律 403（前端即使隐藏按钮，后端仍拒绝）。
  if (action === 'keep' && fromNeedLicense && !isSupervisor(perms)) {
    throw new ApiError('OVERRIDE_FORBIDDEN', 403, '该操作需要主管权限');
  }
  if ((action === 'keep' || action === 'need_license') && note.length < 5) {
    throw new ApiError('NOTE_TOO_SHORT', 422, '说明至少 5 个字');
  }

  const nextStatus: Mark['status'] =
    action === 'keep' ? 'kept' : action === 'delete' ? 'deleted' : 'need_license';
  mark.status = nextStatus;
  mark.note = note;
  mark.updated_by = isSupervisor(perms) ? 'supervisor.demo' : 'staff.demo';
  mark.updated_at = new Date().toISOString();
  return clone(mark);
}

export interface AddMarkInput {
  project_id: string;
  start: number;
  end: number;
  type: Mark['type'];
  reason: string;
}

export async function addMark(input: AddMarkInput): Promise<Mark> {
  const s = ensureStore(input.project_id);
  if (input.start < 0 || input.end > s.transcript.text.length || input.start >= input.end) {
    throw new ApiError('INVALID_RANGE', 422, '区间不合法');
  }
  const dup = s.transcript.marks.find((m) => m.start === input.start && m.end === input.end);
  if (dup) throw new ApiError('MARK_EXISTS', 409, '该片段已被标记');
  s.seq += 1;
  const mark: Mark = {
    id: 'mk-' + String(s.seq).padStart(3, '0'),
    start: input.start,
    end: input.end,
    type: input.type,
    source: 'manual',
    reason: input.reason,
    confidence: 1,
    status: 'pending',
    note: '',
    updated_by: 'user',
    updated_at: new Date().toISOString()
  };
  s.transcript.marks.push(mark);
  return clone(mark);
}
