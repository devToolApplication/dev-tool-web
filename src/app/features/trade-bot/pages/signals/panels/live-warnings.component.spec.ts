import { describe, expect, it } from 'vitest';
import { render } from '../../../testing/render';
import { LiveWarningsComponent } from './live-warnings.component';

const row = (over: Record<string, unknown>) => ({ setupCode: 'S1', version: 1, liveWinRatePct: 50, oosWinRatePct: 50, liveAvgR: 0.2, oosAvgR: 0.2, signals: 8, totalR: 1, ...over });

describe('LiveWarningsComponent', () => {
  it('chỉ cảnh báo setup kém hơn ngoài mẫu, kèm số thật và số kỳ vọng', () => {
    const { el } = render(LiveWarningsComponent, { data: [row({}), row({ setupCode: 'BAD', liveWinRatePct: 30 })] });
    expect(el.querySelectorAll('app-alert').length).toBe(1);
    expect(el.textContent).toContain('BAD');
    expect(el.textContent).toContain('30.0%');
    expect(el.textContent).toContain('50.0%');
  });
  it('không có setup kém thì không hiện gì', () => {
    expect(render(LiveWarningsComponent, { data: [row({})] }).el.querySelector('app-alert')).toBeNull();
  });
});
