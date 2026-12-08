import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { SensitivePage } from '../../src/pages/SensitivePage';
import { __resetMock } from '../../src/services/ipSensitive';

function activeRowId(): string | null {
  const active = document.querySelector('.mark-item--active') as HTMLElement | null;
  return active ? active.getAttribute('data-mark-id') : null;
}

describe('AC4 J/K 在待处置标记之间跳转', () => {
  beforeEach(() => __resetMock());

  it('J 依次跳到待处置标记，K 反向，到首尾即停住不循环', async () => {
    const user = userEvent.setup();
    render(<SensitivePage />);
    await waitFor(() => expect(screen.getByTestId('sensitive-page')).toBeInTheDocument());

    const pendingIds = screen
      .getAllByTestId('mark-item')
      .filter((el) => el.getAttribute('data-mark-status') === 'pending')
      .map((el) => el.getAttribute('data-mark-id'));
    expect(pendingIds.length).toBeGreaterThanOrEqual(3);

    await user.keyboard('j');
    expect(activeRowId()).toBe(pendingIds[0]);
    await user.keyboard('j');
    expect(activeRowId()).toBe(pendingIds[1]);
    await user.keyboard('j');
    expect(activeRowId()).toBe(pendingIds[2]);
    // K 反向
    await user.keyboard('k');
    expect(activeRowId()).toBe(pendingIds[1]);
    await user.keyboard('k');
    expect(activeRowId()).toBe(pendingIds[0]);
    // 已在首条再按 K：停在首条，不回到末条
    await user.keyboard('k');
    expect(activeRowId()).toBe(pendingIds[0]);
  });

  it('输入框聚焦时按 J 不跳转', async () => {
    const user = userEvent.setup();
    render(<SensitivePage />);
    await waitFor(() => expect(screen.getByTestId('sensitive-page')).toBeInTheDocument());
    // 打开保留面板让说明框出现
    const firstPending = screen.getAllByTestId('mark-item').find((el) => el.getAttribute('data-mark-status') === 'pending')!;
    await user.click(firstPending);
    await user.click(screen.getByTestId('act-keep'));
    const note = screen.getByTestId('disposition-note');
    await user.click(note);
    const before = activeRowId();
    await user.keyboard('j');
    expect(activeRowId()).toBe(before);
  });

  it('unmount 后按 J 不再触发跳转', async () => {
    const user = userEvent.setup();
    const { unmount } = render(<SensitivePage />);
    await waitFor(() => expect(screen.getByTestId('sensitive-page')).toBeInTheDocument());
    await user.keyboard('j');
    expect(activeRowId()).toBeTruthy();
    unmount();
    // 卸载后 DOM 清空，keydown 不应报错
    await user.keyboard('j');
    expect(document.querySelector('.mark-item--active')).toBeNull();
  });

  it('在末条按 J 仍停在末条（不回绕到首条）', async () => {
    const user = userEvent.setup();
    render(<SensitivePage />);
    await waitFor(() => expect(screen.getByTestId('sensitive-page')).toBeInTheDocument());
    const pendingIds = screen
      .getAllByTestId('mark-item')
      .filter((el) => el.getAttribute('data-mark-status') === 'pending')
      .map((el) => el.getAttribute('data-mark-id'));
    for (let i = 0; i < pendingIds.length; i += 1) await user.keyboard('j');
    const lastId = pendingIds[pendingIds.length - 1];
    expect(activeRowId()).toBe(lastId);
    const before = activeRowId();
    await user.keyboard('j');
    expect(activeRowId()).toBe(before);
    expect(activeRowId()).toBe(lastId);
    expect(activeRowId()).not.toBe(pendingIds[0]);
  });

  it('在首条按 K 仍停在首条（不回绕到末条）', async () => {
    const user = userEvent.setup();
    render(<SensitivePage />);
    await waitFor(() => expect(screen.getByTestId('sensitive-page')).toBeInTheDocument());
    const pendingIds = screen
      .getAllByTestId('mark-item')
      .filter((el) => el.getAttribute('data-mark-status') === 'pending')
      .map((el) => el.getAttribute('data-mark-id'));
    await user.keyboard('j');
    expect(activeRowId()).toBe(pendingIds[0]);
    await user.keyboard('k');
    expect(activeRowId()).toBe(pendingIds[0]);
    await user.keyboard('k');
    expect(activeRowId()).toBe(pendingIds[0]);
    expect(activeRowId()).not.toBe(pendingIds[pendingIds.length - 1]);
  });

  it('初始未选中时按 K 不选中任何条目（保持 null）', async () => {
    const user = userEvent.setup();
    render(<SensitivePage />);
    await waitFor(() => expect(screen.getByTestId('sensitive-page')).toBeInTheDocument());
    expect(activeRowId()).toBeNull();
    await user.keyboard('k');
    expect(activeRowId()).toBeNull();
  });

  it('初始未选中时按 J 选中第一条待处置标记', async () => {
    const user = userEvent.setup();
    render(<SensitivePage />);
    await waitFor(() => expect(screen.getByTestId('sensitive-page')).toBeInTheDocument());
    const pendingIds = screen
      .getAllByTestId('mark-item')
      .filter((el) => el.getAttribute('data-mark-status') === 'pending')
      .map((el) => el.getAttribute('data-mark-id'));
    expect(activeRowId()).toBeNull();
    await user.keyboard('j');
    expect(activeRowId()).toBe(pendingIds[0]);
  });

  it('J/K 按全部待处置项推进：mk-003 已处置故 002 之后是 004', async () => {
    const user = userEvent.setup();
    render(<SensitivePage />);
    await waitFor(() => expect(screen.getByTestId('sensitive-page')).toBeInTheDocument());
    // 全量列表里 mk-002 与 mk-004 之间夹着已处置的 mk-003，却被跳过。
    await user.keyboard('j');
    expect(activeRowId()).toBe('mk-001');
    await user.keyboard('j');
    expect(activeRowId()).toBe('mk-002');
    await user.keyboard('j');
    expect(activeRowId()).toBe('mk-004');
    await user.keyboard('j');
    expect(activeRowId()).toBe('mk-005');
    await user.keyboard('k');
    expect(activeRowId()).toBe('mk-004');
    await user.keyboard('k');
    expect(activeRowId()).toBe('mk-002');
  });
});
