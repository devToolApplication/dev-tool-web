import { describe, expect, it } from 'vitest';
import { render } from '../../testing/render';
import { MetricStripComponent } from './metric-strip.component';

describe('MetricStripComponent', () => {
  it('hiện từng chỉ số với nhãn và giá trị', () => {
    const { el } = render(MetricStripComponent, { metrics: [{ key: 'cagr', labelKey: 'tradeBot.metric.cagrPct', value: 12.5, format: 'percent', tone: 'success' }, { key: 'n', labelKey: 'tradeBot.metric.totalTrades', value: null, format: 'number', tone: 'default' }] });
    expect(el.querySelectorAll('app-summary-metric-card').length).toBe(2);
    expect(el.textContent).toContain('12.5');
    expect(el.textContent).toContain('—');
  });
});
