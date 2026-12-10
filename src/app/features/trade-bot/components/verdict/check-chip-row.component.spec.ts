import { describe, expect, it } from 'vitest';
import { render } from '../../testing/render';
import { CheckChipRowComponent } from './check-chip-row.component';

describe('CheckChipRowComponent', () => {
  const checks = Array.from({ length: 8 }, (_, i) => ({ key: 'totalTrades', value: i % 2 === 0 ? 200 : 10, threshold: 100, op: 'GTE' as const }));
  it('hiện chip cho từng kiểm tra', () => {
    const { el } = render(CheckChipRowComponent, { checks: checks.slice(0, 3) });
    expect(el.querySelectorAll('li').length).toBe(3);
  });
  it('compact → gom phần dư vào chip "+N"', () => {
    const { el } = render(CheckChipRowComponent, { checks, compact: true });
    expect(el.querySelectorAll('li').length).toBe(5);
    expect(el.textContent).toContain('+4');
  });
});
