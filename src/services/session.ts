/**
 * 服务端会话表（mock）。角色只存在于这张表里，客户端只能持有一个不透明令牌，
 * 无法声明自己的角色；服务层每次调用都从 token 解析出 Session 后再判定权限。
 * 真实部署时这张表由 IAM / 会话服务持有，解析逻辑不变。
 */

export interface Session {
  token: string;
  userId: string;
  name: string;
  isSupervisor: boolean;
}

/** 令牌 -> 服务端会话记录。值为唯一事实来源，前端不得据此冒充。 */
export const MOCK_TOKENS: Record<string, Session> = {
  'tok-supervisor': { token: 'tok-supervisor', userId: 'u-9001', name: '周敏', isSupervisor: true },
  'tok-agent': { token: 'tok-agent', userId: 'u-0021', name: '李哲', isSupervisor: false }
};

/** 与 ipSensitive 中同构的 401 错误（此处不 import，避免循环依赖）。 */
export class SessionError extends Error {
  code: string;
  status: number;
  constructor(code: string, status: number, message: string) {
    super(message);
    this.name = 'SessionError';
    this.code = code;
    this.status = status;
  }
}

/** 由令牌解析会话；未知或缺失令牌一律 401 UNAUTHENTICATED。 */
export function resolveSession(token: string | null | undefined): Session {
  if (!token || typeof token !== 'string') {
    throw new SessionError('UNAUTHENTICATED', 401, '未登录或会话已失效');
  }
  const found = MOCK_TOKENS[token];
  if (!found) {
    throw new SessionError('UNAUTHENTICATED', 401, '未登录或会话已失效');
  }
  return { ...found };
}
