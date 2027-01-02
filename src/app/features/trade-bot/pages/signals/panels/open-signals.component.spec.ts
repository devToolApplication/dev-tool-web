import { describe, expect, it, vi } from 'vitest';
import { toSignal } from '../../../models/signal/signal.mapper';
import { render } from '../../../testing/render';
import { OpenSignalsComponent } from './open-signals.component';

type SignalGrade = { readonly level: 'STRONG' | 'NORMAL' | 'WEAK'; readonly comment: string } | null;

const sig = (id: string, status = 'PENDING_ENTRY', grade?: SignalGrade) => ({
  ...toSignal({ id, barTime: '2026-01-01T00:00:00Z', setup: { code: 'S1', version: 1 }, instrumentId: 'BTCUSDT', side: 'SELL', status, plan: { refPrice: 100, sl: 101, tp: 97 } }),
  ...(grade !== undefined ? { grade } : {}),
});

describe('OpenSignalsComponent', () => {
  it('hiện số tín hiệu mở và số đang chờ vào lệnh', () => {
    const { el } = render(OpenSignalsComponent, { signals: [sig('a'), sig('b', 'OPEN')] });
    expect(el.querySelectorAll('.item').length).toBe(2);
    expect(el.querySelectorAll('app-stat-strip .stat')).toHaveLength(2);
    expect(el.querySelector('app-stat-strip')?.textContent).toContain('Đang mở2');
    expect(el.querySelector('app-stat-strip')?.textContent).toContain('Chờ vào lệnh1');
  });
  it('thẻ ghi rõ giá vào, cắt lỗ, chốt lời', () => {
    const { el } = render(OpenSignalsComponent, { signals: [sig('a')] });
    expect(Array.from(el.querySelectorAll('.price b')).map((b) => b.textContent)).toEqual(['100', '101', '97']);
  });
  it('openSignals_showsGradeLabelAndComment', () => {
    const grades = [
      { level: 'STRONG', comment: 'e2e-tradebot-ai-flows-grade-strong' },
      { level: 'NORMAL', comment: 'e2e-tradebot-ai-flows-grade-normal' },
      { level: 'WEAK', comment: 'e2e-tradebot-ai-flows-grade-weak' },
    ] as const;
    const { el } = render(OpenSignalsComponent, { signals: grades.map((grade, index) => sig(String(index), 'PENDING_ENTRY', grade)) });
    const text = el.textContent ?? '';
    expect(text).toContain('Mạnh');
    expect(text).toContain('Trung bình');
    expect(text).toContain('Yếu');
    for (const grade of grades) expect(text).toContain(grade.comment);
    expect(text).not.toContain('STRONG');
    expect(text).not.toContain('NORMAL');
    expect(text).not.toContain('WEAK');
  });
  it('signalWithoutGrade_showsNothing', () => {
    const { el } = render(OpenSignalsComponent, { signals: [sig('a'), sig('b', 'PENDING_ENTRY', null)] });
    expect(el.textContent).not.toContain('Mạnh');
    expect(el.textContent).not.toContain('Trung bình');
    expect(el.textContent).not.toContain('Yếu');
    expect(el.textContent).not.toContain('STRONG');
    expect(el.textContent).not.toContain('NORMAL');
    expect(el.textContent).not.toContain('WEAK');
    expect(el.textContent).not.toContain('e2e-tradebot-ai-flows-grade');
  });
  it('không có tín hiệu → báo trống', () => {
    const { el } = render(OpenSignalsComponent, { signals: [] });
    expect(el.querySelector('.empty')).not.toBeNull();
  });
  it('tải lỗi → ô lỗi có nút Thử lại, không báo trống', () => {
    const r = render(OpenSignalsComponent, { signals: [], error: 'Hỏng' });
    expect(r.el.querySelector('app-error-state')).not.toBeNull();
    expect(r.el.querySelector('app-error-state button')).not.toBeNull();
    expect(r.el.querySelector('.empty')).toBeNull();
  });
  it('bấm một thẻ → phát pick kèm tín hiệu đó', () => {
    const r = render(OpenSignalsComponent, { signals: [sig('a')] });
    const fn = vi.fn();
    r.c.pick.subscribe(fn);
    (r.el.querySelector('.item') as HTMLElement).click();
    expect(fn.mock.calls[0][0].id).toBe('a');
  });
});
