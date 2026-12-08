import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { SensitivePage } from '../../src/pages/SensitivePage';
import { DispositionPanel } from '../../src/components/DispositionPanel';
import { __resetMock, updateMark, ApiError } from '../../src/services/ipSensitive';
import { createMockTranscript } from '../../src/mock/sensitive';
import type { Mark } from '../../src/types';

async function selectNeedLicenseItem() {
  const items = screen.getAllByTestId('mark-item');
  const target = items.find((el) => el.getAttribute('data-mark-status') === 'need_license');
  if (target) {
    await userEvent.click(target);
    return;
  }
  // mock 无 need_license 项时，点击任意 pending 项后由单测直接渲染面板验证亦可
  await userEvent.click(items[0]);
}

const needLicenseMark: Mark = {
  id: 'mk-x', start: 0, end: 2, type: 'commercial', source: 'model',
  reason: '示例', confidence: 0.8, status: 'need_license', note: '原说明够长', updated_by: 'u', updated_at: ''
};

describe('AC3 非主管看不到 need_license 改为保留的按钮', () => {
  beforeEach(() => __resetMock());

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

  it('页面以普通员工角色渲染时，任何标记都不出现 override 按钮', async () => {
    render(<SensitivePage />);
    await waitFor(() => expect(screen.getByTestId('sensitive-page')).toBeInTheDocument());
    // 遍历若干标记
    const items = screen.getAllByTestId('mark-item');
    for (const it of items.slice(0, 5)) {
      await userEvent.click(it);
      expect(screen.queryByTestId('override-to-keep')).toBeNull();
    }
  });

  it('后端对非主管把 need_license 改保留返回 403 OVERRIDE_FORBIDDEN', async () => {
    const t = createMockTranscript();
    const nl = t.marks.find((m) => m.status === 'need_license')!;
    expect(nl).toBeTruthy();
    await expect(
      updateMark('proj-demo-001', nl.id, { action: 'keep', note: '足够长的说明' }, { permissions: [] })
    ).rejects.toMatchObject({ code: 'OVERRIDE_FORBIDDEN', status: 403 });
    try {
      await updateMark('proj-demo-001', nl.id, { action: 'keep', note: '足够长的说明' }, { permissions: [] });
    } catch (e) {
      expect(e).toBeInstanceOf(ApiError);
    }
  });
});