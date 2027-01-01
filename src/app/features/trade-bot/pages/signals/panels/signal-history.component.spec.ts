import { describe, expect, it, vi } from 'vitest';
import { toSignal } from '../../../models/signal/signal.mapper';
import { render } from '../../../testing/render';
import { SignalHistoryComponent } from './signal-history.component';

type SignalGrade = { readonly level: 'STRONG' | 'NORMAL' | 'WEAK'; readonly comment: string } | null;

const sig = (id: string, status = 'ENTERED', grade?: SignalGrade) => ({
  ...toSignal({ id, barTime: '2026-01-01T00:00:00Z', setup: { code: 'S1', version: 1 }, instrumentId: 'BTCUSDT', side: 'SELL', status, plan: { refPrice: 100, sl: 101, tp: 97 } }),
  ...(grade !== undefined ? { grade } : {}),
});
const page = { page: 0, size: 20, totalElements: 2 };

describe('SignalHistoryComponent', () => {
  it('hiện bảng lịch sử tín hiệu', () => {
    const { el } = render(SignalHistoryComponent, { rows: [sig('a'), sig('b', 'SL')], page });
    expect(el.querySelector('app-table')).not.toBeNull();
  });
  it('hiện grade trong lịch sử và không hiện grade khi chưa chấm', () => {
    const grade = { level: 'NORMAL', comment: 'e2e-tradebot-ai-flows-grade-normal' } as const;
    const { el } = render(SignalHistoryComponent, { rows: [sig('graded', 'ENTERED', grade), sig('ungraded')], page });
    const rows = el.querySelectorAll('[role="rowgroup"] [role="row"]');
    expect(rows[0]?.textContent).toContain('Trung bình');
    expect(rows[0]?.textContent).toContain(grade.comment);
    expect(rows[0]?.textContent).not.toContain('STRONG');
    expect(rows[0]?.textContent).not.toContain('NORMAL');
    expect(rows[0]?.textContent).not.toContain('WEAK');
    expect(rows[1]?.textContent).not.toContain('Mạnh');
    expect(rows[1]?.textContent).not.toContain('Trung bình');
    expect(rows[1]?.textContent).not.toContain('Yếu');
    expect(rows[1]?.textContent).not.toContain('STRONG');
    expect(rows[1]?.textContent).not.toContain('NORMAL');
    expect(rows[1]?.textContent).not.toContain('WEAK');
    expect(rows[1]?.textContent).not.toContain('e2e-tradebot-ai-flows-grade');
    expect(rows[1]?.textContent).not.toContain(grade.comment);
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
