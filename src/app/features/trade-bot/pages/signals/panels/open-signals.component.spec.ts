import { describe, expect, it, vi } from 'vitest';
import { toSignal } from '../../../models/signal/signal.mapper';
import { render } from '../../../testing/render';
import { OpenSignalsComponent } from './open-signals.component';

const sig = (id: string, status = 'PENDING_ENTRY') => toSignal({ id, barTime: '2026-01-01T00:00:00Z', setup: { code: 'S1', version: 1 }, instrumentId: 'BTCUSDT', side: 'SELL', status, plan: { refPrice: 100, sl: 101, tp: 97 } });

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
