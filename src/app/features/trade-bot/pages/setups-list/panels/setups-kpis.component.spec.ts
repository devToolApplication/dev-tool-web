import { describe, expect, it } from 'vitest';
import { render } from '../../../testing/render';
import { SetupsKpisComponent } from './setups-kpis.component';

describe('SetupsKpisComponent', () => {
  it('hiện 4 thẻ KPI; có số liệu thì hiện đã duyệt / tổng', () => {
    const { el } = render(SetupsKpisComponent, { counts: { approved: 3, total: 10, latestPass: 5, live30Signals: 12, live30R: 2.5, awaitingAiThreads: 4 } });
    expect(el.querySelectorAll('app-summary-metric-card').length).toBe(4);
    expect(el.textContent).toContain('3 / 10');
    expect(el.textContent).toContain('5 / 10');
  });
  it('chưa có số liệu → vẫn dựng 4 thẻ, không lỗi', () => {
    expect(render(SetupsKpisComponent, { counts: null, loading: true }).el.querySelectorAll('app-summary-metric-card').length).toBe(4);
  });
});
