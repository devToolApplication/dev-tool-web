import { describe, expect, it } from 'vitest';
import { render } from '../../testing/render';
import { VerdictBadgeComponent } from './verdict-badge.component';

describe('VerdictBadgeComponent', () => {
  const text = (inputs: Record<string, unknown>) => render(VerdictBadgeComponent, inputs).el.textContent ?? '';
  it('đạt / không đạt / chưa có / đang chạy có dấu hiệu khác nhau, không chỉ màu', () => {
    expect(text({ pass: true })).toContain('✓');
    expect(text({ pass: false })).toContain('✕');
    expect(text({ pass: null })).toContain('—');
    expect(text({ running: true, pass: true })).toContain('◌');
  });
});
