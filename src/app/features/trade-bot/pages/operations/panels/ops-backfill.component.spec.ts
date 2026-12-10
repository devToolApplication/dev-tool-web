import { describe, expect, it } from 'vitest';
import { render } from '../../../testing/render';
import { OpsBackfillComponent } from './ops-backfill.component';

describe('OpsBackfillComponent', () => {
  it('mỗi coin một dòng kèm tiến độ tháng', () => {
    const { el } = render(OpsBackfillComponent, { items: [{ symbol: 'BTCUSDT', monthsDone: 3, monthsTotal: 6 }, { symbol: 'ETHUSDT', monthsDone: 0, monthsTotal: 0 }] });
    expect(el.querySelectorAll('li').length).toBe(2);
    expect(el.textContent).toContain('BTCUSDT');
    expect(el.textContent).toContain('3 / 6');
  });
  it('danh sách rỗng → trạng thái trống, không có dòng nào', () => {
    expect(render(OpsBackfillComponent, { items: [] }).el.querySelectorAll('li').length).toBe(0);
  });
});
