import { describe, it, expect } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { SensitivePage } from '../../src/pages/SensitivePage';
import { buildSegments } from '../../src/lib/segment';
import { createMockTranscript } from '../../src/mock/sensitive';

describe('AC1 四类底色与图标 + 图例', () => {
  it('四类标记以不同底色和图标显示，图例完整', async () => {
    render(<SensitivePage />);
    await waitFor(() => expect(screen.getByTestId('sensitive-page')).toBeInTheDocument());

    // 图例四项齐全，每项含图标
    const legends = screen.getAllByTestId('legend-item');
    expect(legends).toHaveLength(4);
    const legendTypes = legends.map((l) => l.getAttribute('data-type'));
    expect(new Set(legendTypes)).toEqual(new Set(['pii', 'commercial', 'brand', 'other']));
    legends.forEach((l) => {
      expect(l.querySelector('[data-icon]')).not.toBeNull();
      expect(l.textContent && l.textContent.trim().length).toBeGreaterThan(0);
    });

    const segments = await screen.findAllByTestId('mark-segment');
    expect(segments.length).toBeGreaterThanOrEqual(4);

    // 每个高亮片段都内含对应图标元素
    segments.forEach((s) => {
      const type = s.getAttribute('data-mark-type');
      const icon = s.querySelector('[data-icon]');
      expect(icon).not.toBeNull();
      expect(icon!.getAttribute('data-icon')).toBe(type);
    });

    // 底色去重后为 4 种
    const colors = new Set(segments.map((s) => window.getComputedStyle(s).backgroundColor));
    expect(colors.size).toBe(4);
  });

  it('跨类型重叠片段按优先级取色且 data-mark-ids 含全部 id', () => {
    const t = createMockTranscript();
    const segs = buildSegments(t.text, t.marks);
    const overlap = segs.filter((s) => s.markIds.length > 1);
    expect(overlap.length).toBeGreaterThanOrEqual(1);
    const seg = overlap[0];
    // 含两条 id
    expect(seg.markIds.length).toBe(2);
    // commercial 与 other 跨类型重叠：按优先级 commercial(1) 优先于 other(3)
    expect(seg.types).toContain('commercial');
    expect(seg.types).toContain('other');
    expect(seg.type).toBe('commercial');
  });

  it('图例点击可只看单一类型', async () => {
    const { container } = render(<SensitivePage />);
    await waitFor(() => expect(screen.getByTestId('sensitive-page')).toBeInTheDocument());
    const legend = screen.getAllByTestId('legend-item').find((l) => l.getAttribute('data-type') === 'brand')!;
    fireEvent.click(legend);
    await waitFor(() => {
      const segs = container.querySelectorAll('[data-testid="mark-segment"]');
      expect(segs.length).toBeGreaterThan(0);
      segs.forEach((s) => expect(s.getAttribute('data-mark-type')).toBe('brand'));
    });
  });
});