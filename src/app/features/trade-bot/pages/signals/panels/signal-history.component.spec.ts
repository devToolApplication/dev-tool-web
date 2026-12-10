import { describe, expect, it, vi } from 'vitest';
import { toSignal } from '../../../models/signal/signal.mapper';
import { render } from '../../../testing/render';
import { SignalHistoryComponent } from './signal-history.component';

const sig = (id: string, status = 'TP') => toSignal({ id, time: '2026-01-01T00:00:00Z', setupCode: 'S1', version: 1, instrumentId: 'BTCUSDT', side: 'SELL', status, plan: { entry: 100, sl: 101, tp: 97 }, price: 100, r: null, closedAt: null });
const page = { page: 0, size: 20, totalElements: 2 };

describe('SignalHistoryComponent', () => {
  it('hiện bảng lịch sử tín hiệu', () => {
    const { el } = render(SignalHistoryComponent, { rows: [sig('a'), sig('b', 'SL')], page });
    expect(el.querySelector('app-table')).not.toBeNull();
  });
  it('có tín hiệu mới → hiện banner; bấm hành động phát showNew', () => {
    const none = render(SignalHistoryComponent, { rows: [], page, newCount: 0 });
    expect(none.el.querySelector('app-alert')).toBeNull();
    const r = render(SignalHistoryComponent, { rows: [], page, newCount: 3 });
    expect(r.el.querySelector('app-alert')).not.toBeNull();
    const fn = vi.fn();
    r.c.showNew.subscribe(fn);
    (r.el.querySelector('app-alert button') as HTMLElement).click();
    expect(fn).toHaveBeenCalled();
  });
});
