import { describe, expect, it } from 'vitest';
import { render } from '../../../testing/render';
import { OpsBackfillComponent } from './ops-backfill.component';

describe('OpsBackfillComponent', () => {
  it('một dòng gồm từng coin và tiến độ tháng', () => {
    const { el } = render(OpsBackfillComponent, { items: [{ symbol: 'BTCUSDT', monthsDone: 3, monthsTotal: 6 }, { symbol: 'ETHUSDT', monthsDone: 0, monthsTotal: 0 }] });
    expect(el.querySelector('app-chip')?.textContent).toContain('2 coin');
    expect(el.textContent).toContain('BTCUSDT');
    expect(el.textContent).toContain('BTCUSDT 3/6');
  });
  it('danh sách rỗng → trạng thái trống, không có dòng nào', () => {
    expect(render(OpsBackfillComponent, { items: [] }).el.querySelector('p')).toBeNull();
  });
});
