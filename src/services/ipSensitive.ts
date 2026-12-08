import type { Mark, Permissions, Transcript, DispositionAction } from '../types';
import { createMockTranscript } from '../mock/sensitive';
import { resolveSession, Session } from './session';

/**
 * 接口桩（mock 后端）。真实后端契约为：
 *   GET   /api/ip/projects/{id}/transcript  -> { project_id, text, marks }
 *   PATCH /api/ip/marks/{markId}            -> { mark }
 *   POST  /api/ip/marks                     -> { mark }
 *   GET   /api/iam/me/permissions           -> { permissions: [] }
 * 本文件用内存 store 实现同一契约，便于无后端演示与测试。
 *
 * 鉴权约定：所有导出的服务调用第一个参数都是 Session（由令牌解析而来）。
 * 客户端不可声明角色——任何请求体里携带的 role / isSupervisor 字段一律被忽略，
 * 权限只从 session 记录（服务端令牌表）读取。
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

/**
 * 每次调用都重新解析令牌，解析失败（缺失/伪造/过期）抛 401 UNAUTHENTICATED。
 * 真实后端在此处校验签名与有效期，语义一致。
 */
function authenticate(session: Session | null | undefined): Session {
  const raw = session && typeof session.token === 'string' ? session.token : null;
  try {
    return resolveSession(raw);
  } catch (e) {
    const err = e as { code?: string; message?: string };
    throw new ApiError(err.code || 'UNAUTHENTICATED', 401, err.message || '未登录或会话已失效');
  }
}

/** 读接口：令牌非法即 401，不做匿名兜底。 */
export async function getTranscript(projectId: string, session: Session): Promise<Transcript> {
  authenticate(session);
  const s = ensureStore(projectId);
  return clone(s.transcript);
}

/** 权限集合由服务端按会话角色下发，前端只消费结果，不自行拼装。 */
export async function getPermissions(session: Session): Promise<Permissions> {
  const me = authenticate(session);
  return {
    permissions: me.isSupervisor ? [OVERRIDE_PERMISSION] : []
  };
}

export function isSupervisor(perms: Permissions): boolean {
  return perms.permissions.includes(OVERRIDE_PERMISSION);
}

export interface UpdateMarkInput {
  /** 客户端唯一可声明的东西是「想要的目标状态」，是否被允许由服务层判定。 */
  next: DispositionAction;
  note?: string;
}

/**
 * 处置单条标记。服务层按 令牌 -> 角色 -> 状态机 依次校验：
 *   1) 令牌无效/缺失，任何写操作 401 UNAUTHENTICATED；
 *   2) 非主管把 need_license 改为保留（next=keep），403 OVERRIDE_FORBIDDEN；
 *   3) 保留/需补授权说明不足 5 字，422 NOTE_TOO_SHORT。
 * 入参中即使伪造 role / isSupervisor 字段，也按令牌解析出的 session 判定。
 */
export async function updateMark(
  projectId: string,
  markId: string,
  input: UpdateMarkInput & { role?: string; isSupervisor?: boolean },
  session: Session
): Promise<Mark> {
  const me = authenticate(session);
  const s = ensureStore(projectId);
  const mark = s.transcript.marks.find((m) => m.id === markId);
  if (!mark) throw new ApiError('MARK_NOT_FOUND', 404, '标记不存在');

  const note = (input.note || '').trim();
  const next = input.next;
  const fromNeedLicense = mark.status === 'need_license';

  // 权限只认 session.isSupervisor；input.role / input.isSupervisor 是客户端数据，直接丢弃。
  if (next === 'keep' && fromNeedLicense && !me.isSupervisor) {
    throw new ApiError('OVERRIDE_FORBIDDEN', 403, '该操作需要主管权限');
  }
  if ((next === 'keep' || next === 'need_license') && note.length < 5) {
    throw new ApiError('NOTE_TOO_SHORT', 422, '说明至少 5 个字');
  }

  const nextStatus: Mark['status'] =
    next === 'keep' ? 'kept' : next === 'delete' ? 'deleted' : 'need_license';
  mark.status = nextStatus;
  mark.note = note;
  mark.updated_by = me.userId;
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

export async function addMark(input: AddMarkInput, session: Session): Promise<Mark> {
  const me = authenticate(session);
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
    updated_by: me.userId,
    updated_at: new Date().toISOString()
  };
  s.transcript.marks.push(mark);
  return clone(mark);
}
