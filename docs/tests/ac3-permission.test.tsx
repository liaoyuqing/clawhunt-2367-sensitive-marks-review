import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { SensitivePage } from '../../src/pages/SensitivePage';
import { DispositionPanel } from '../../src/components/DispositionPanel';
import { __resetMock, updateMark, getPermissions, ApiError } from '../../src/services/ipSensitive';
import { __resetSessions, issueSession, resolveSession, revokeSession, type DemoConfig } from '../../src/services/session';
import { createMockTranscript } from '../../src/mock/sensitive';
import type { Mark } from '../../src/types';

/** 演示配置由运行期注入；测试里内联一份同样结构的配置，令牌在 issue 时随机生成。 */
const DEMO_CONFIG: DemoConfig = {
  accounts: [
    { actor: 'supervisor', userId: 'u-9001', name: '周敏', isSupervisor: true, code: 'DEMO-SUP-2026' },
    { actor: 'staff', userId: 'u-0021', name: '李哲', isSupervisor: false, code: 'DEMO-STAFF-2026' }
  ]
};

let supervisor: Awaited<ReturnType<typeof issueSession>>;
let agent: Awaited<ReturnType<typeof issueSession>>;

const needLicenseMark: Mark = {
  id: 'mk-x', start: 0, end: 2, type: 'commercial', source: 'model',
  reason: '示例', confidence: 0.8, status: 'need_license', note: '原说明够长', updated_by: 'u', updated_at: ''
};

function needLicenseId(): string {
  const t = createMockTranscript();
  return t.marks.find((m) => m.status === 'need_license')!.id;
}

describe('AC3 非主管看不到 need_license 改为保留的按钮', () => {
  beforeEach(async () => {
    __resetMock();
    __resetSessions();
    supervisor = await issueSession('supervisor', DEMO_CONFIG);
    agent = await issueSession('staff', DEMO_CONFIG);
  });

  it('非主管：override-to-keep 节点为 null', () => {
    render(<DispositionPanel mark={needLicenseMark} isSupervisor={false} onApply={() => {}} />);
    expect(screen.queryByTestId('override-to-keep')).toBeNull();
  });

  it('主管：override-to-keep 存在且可点', () => {
    render(<DispositionPanel mark={needLicenseMark} isSupervisor onApply={() => {}} />);
    const btn = screen.getByTestId('override-to-keep');
    expect(btn).toBeInTheDocument();
    expect((btn as HTMLButtonElement).disabled).toBe(false);
  });

  it('页面以普通员工令牌渲染时，任何标记都不出现 override 按钮', async () => {
    window.history.replaceState(null, '', '/?as=agent');
    try {
      render(<SensitivePage />);
      await waitFor(() => expect(screen.getByTestId('sensitive-page')).toBeInTheDocument());
      expect(screen.getByTestId('session-badge').textContent).toContain('普通员工');
      const items = screen.getAllByTestId('mark-item');
      for (const it of items.slice(0, 5)) {
        await userEvent.click(it);
        expect(screen.queryByTestId('override-to-keep')).toBeNull();
      }
    } finally {
      window.history.replaceState(null, '', '/');
    }
  });

  it('非主管令牌把 need_license 改为保留返回 403 OVERRIDE_FORBIDDEN', async () => {
    const id = needLicenseId();
    await expect(
      updateMark('proj-demo-001', id, { next: 'keep', note: '足够长的说明' }, agent)
    ).rejects.toMatchObject({ code: 'OVERRIDE_FORBIDDEN', status: 403 });
    try {
      await updateMark('proj-demo-001', id, { next: 'keep', note: '足够长的说明' }, agent);
    } catch (e) {
      expect(e).toBeInstanceOf(ApiError);
    }
  });

  it('未知令牌被拒绝：resolveSession 抛 401，服务调用不执行', async () => {
    expect(() => resolveSession('not-a-valid-token')).toThrow(/401|会话/);
    await expect(
      updateMark('proj-demo-001', needLicenseId(), { next: 'delete' }, { token: 'not-a-valid-token' } as never)
    ).rejects.toMatchObject({ code: 'UNAUTHENTICATED', status: 401 });
    await expect(getPermissions(null as never)).rejects.toMatchObject({ status: 401 });
  });

  it('令牌随机生成且仅存内存：两次登录令牌不同，登出后立即失效', async () => {
    const again = await issueSession('supervisor', DEMO_CONFIG);
    expect(again.token).not.toBe(supervisor.token);
    expect(supervisor.token).toMatch(/^[0-9a-f-]{36}$/);
    revokeSession(again.token);
    expect(() => resolveSession(again.token)).toThrow(/401|会话/);
  });

  it('演示配置缺失时不签发任何会话', async () => {
    await expect(issueSession('supervisor', { accounts: [] })).rejects.toMatchObject({ status: 401 });
    await expect(issueSession('staff', null)).rejects.toMatchObject({ status: 401 });
  });

  it('入参伪造 role/isSupervisor 字段仍按令牌判定（403）', async () => {
    const forged = { next: 'keep' as const, note: '足够长的说明', role: 'supervisor', isSupervisor: true };
    await expect(
      updateMark('proj-demo-001', needLicenseId(), forged, agent)
    ).rejects.toMatchObject({ code: 'OVERRIDE_FORBIDDEN', status: 403 });
    const perms = await getPermissions(supervisor);
    expect(perms.permissions).toContain('ip.sensitive.override_license');
    const agentPerms = await getPermissions(agent);
    expect(agentPerms.permissions).toEqual([]);
  });
});