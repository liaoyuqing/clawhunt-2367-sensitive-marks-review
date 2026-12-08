/**
 * 服务端会话表（演示用内存实现）。
 * 令牌在登录时用 crypto.randomUUID() 随机生成，只存在本进程内存的 Map 里；
 * 仓库与前端代码中不含任何固定令牌，克隆仓库也拿不到主管身份。
 * 登录码来自运行期 `/demo-config.json`（仓库仅提供 public/demo-config.example.json，值时演示值）。
 * 真实部署时这张表与登录码校验都由 IAM / 会话服务持有，解析逻辑不变。
 */

export interface Session {
  token: string;
  userId: string;
  name: string;
  isSupervisor: boolean;
}

export interface DemoAccount {
  userId: string;
  name: string;
  isSupervisor: boolean;
  code: string;
  actor?: string;
}

export interface DemoConfig {
  accounts: DemoAccount[];
}

/** 会话存储：token -> Session。进程重启即清空，无持久化。 */
const sessions = new Map<string, Session>();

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

/** 运行期读取演示账号配置；取不到或格式不对即视为未配置。 */
export async function loadDemoConfig(): Promise<DemoConfig | null> {
  try {
    const res = await fetch('/demo-config.json', { cache: 'no-store' });
    if (!res.ok) return null;
    const data = (await res.json()) as DemoConfig;
    return Array.isArray(data?.accounts) ? data : null;
  } catch {
    return null;
  }
}

/** 按运行期配置为指定演示账号签发随机令牌；配置缺失或账号不存在抛 401。 */
export async function issueSession(actor: string, config?: DemoConfig | null): Promise<Session> {
  const cfg = config === undefined ? await loadDemoConfig() : config;
  const account = cfg?.accounts.find((a) => (a.actor || '') === actor);
  if (!account) throw new SessionError('UNAUTHENTICATED', 401, '演示账号配置缺失或未启用');
  const session: Session = {
    token: crypto.randomUUID(),
    userId: account.userId,
    name: account.name,
    isSupervisor: account.isSupervisor
  };
  sessions.set(session.token, session);
  return { ...session };
}

/** 由令牌解析会话；未知或缺失令牌一律 401 UNAUTHENTICATED。 */
export function resolveSession(token: string | null | undefined): Session {
  const found = token && typeof token === 'string' ? sessions.get(token) : undefined;
  if (!found) throw new SessionError('UNAUTHENTICATED', 401, '未登录或会话已失效');
  return { ...found };
}

/** 登出：从会话表移除该令牌。 */
export function revokeSession(token: string | null | undefined): void {
  if (token) sessions.delete(token);
}

/** 测试用：清空会话表。 */
export function __resetSessions(): void {
  sessions.clear();
}