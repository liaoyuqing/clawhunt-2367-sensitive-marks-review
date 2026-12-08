import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { SensitivePage } from '../../src/pages/SensitivePage';
import { __resetMock } from '../../src/services/ipSensitive';

async function openFirstPendingKeep() {
  render(<SensitivePage />);
  await waitFor(() => expect(screen.getByTestId('sensitive-page')).toBeInTheDocument());
  const firstPending = screen
    .getAllByTestId('mark-item')
    .find((el) => el.getAttribute('data-mark-status') === 'pending')!;
  await userEvent.click(firstPending);
  await userEvent.click(screen.getByTestId('act-keep'));
  return screen.getByTestId('disposition-submit') as HTMLButtonElement;
}

describe('AC2 保留说明 ≥5 字校验', () => {
  beforeEach(() => __resetMock());

  it('未填写说明时提交按钮禁用，填 4 字仍禁用，填 5 字可点', async () => {
    const user = userEvent.setup();
    const submit = await openFirstPendingKeep();
    const note = screen.getByTestId('disposition-note') as HTMLTextAreaElement;

    // 未填
    expect(submit.disabled).toBe(true);
    expect(screen.getByTestId('note-error')).toBeInTheDocument();

    // 4 字
    await user.clear(note);
    await user.type(note, '四个汉字');
    expect(note.value).toBe('四个汉字');
    expect(submit.disabled).toBe(true);

    // 5 字
    await user.type(note, '已');
    expect(note.value.length).toBe(5);
    expect(submit.disabled).toBe(false);
  });

  it('填 5 字提交后该条状态更新为保留', async () => {
    const user = userEvent.setup();
    const submit = await openFirstPendingKeep();
    await user.type(screen.getByTestId('disposition-note'), '已确认可公开');
    expect(submit.disabled).toBe(false);
    await user.click(submit);
    await waitFor(() => {
      const changed = screen
        .getAllByTestId('mark-item')
        .filter((el) => el.getAttribute('data-mark-status') === 'kept');
      expect(changed.length).toBeGreaterThanOrEqual(1);
    });
  });
});
