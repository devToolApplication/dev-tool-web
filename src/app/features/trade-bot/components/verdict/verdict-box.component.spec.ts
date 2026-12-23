import { describe, expect, it } from 'vitest';
import { render } from '../../testing/render';
import { VerdictBoxComponent } from './verdict-box.component';

const checks = [
  { key: 'cagrPct', value: 18, threshold: 15, op: 'GTE' },
  { key: 'maxDrawdownPct', value: 24.3, threshold: 20, op: 'LTE' },
];

describe('VerdictBoxComponent', () => {
  it('không đạt: nêu rõ điều kiện trượt, điều kiện đạt gập lại', () => {
    const { el } = render(VerdictBoxComponent, { checks, pass: false });
    expect(el.querySelector('.box--fail')).not.toBeNull();
    expect(el.querySelectorAll('.failed li').length).toBe(1);
    expect(el.querySelector('.failed')?.textContent).toContain('24.3%');
    expect(el.querySelector('details')?.hasAttribute('open')).toBe(false);
    expect(el.querySelectorAll('details li').length).toBe(1);
  });
  it('đạt: khung xanh, không có danh sách trượt', () => {
    const { el } = render(VerdictBoxComponent, { checks: [checks[0]], pass: true });
    expect(el.querySelector('.box--pass')).not.toBeNull();
    expect(el.querySelector('.failed')).toBeNull();
  });
});
