import { describe, expect, it } from 'vitest';
import { render } from '../../../testing/render';
import { SetupsKpisComponent } from './setups-kpis.component';

describe('SetupsKpisComponent', () => {
  it('một dải 4 số; đã duyệt / tổng và lần chạy đạt / tổng', () => {
    const { el } = render(SetupsKpisComponent, { counts: { approved: 3, total: 10, latestPass: 5, live30Signals: 12, live30R: 2.5, awaitingAiThreads: 4 } });
    expect(el.querySelectorAll('app-stat-strip .stat').length).toBe(4);
    expect(el.textContent).toContain('3 / 10');
    expect(el.textContent).toContain('5 / 10');
  });
  it('chưa có số liệu → vẫn 4 ô với dấu —', () => {
    const { el } = render(SetupsKpisComponent, { counts: null });
    expect(el.querySelectorAll('.stat').length).toBe(4);
    expect(el.textContent).toContain('—');
  });
});
