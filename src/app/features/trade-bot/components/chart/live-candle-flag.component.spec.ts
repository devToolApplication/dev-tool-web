import { describe, expect, it, vi } from 'vitest';
import { render } from '../../testing/render';
import { LiveCandleFlagComponent } from './live-candle-flag.component';

describe('LiveCandleFlagComponent', () => {
  it('tắt → không hiện gì; bật → có nhãn trạng thái', () => {
    expect(render(LiveCandleFlagComponent, { on: false }).el.querySelector('.flag')).toBeNull();
    expect(render(LiveCandleFlagComponent, { on: true }).el.querySelector('.flag[role="status"]')).not.toBeNull();
  });
  it('mất nhịp (stale) → đổi lớp và chữ so với đang chạy', () => {
    const live = render(LiveCandleFlagComponent, { on: true }).el;
    const stale = render(LiveCandleFlagComponent, { on: true, stale: true }).el;
    expect(stale.querySelector('.flag--stale')).not.toBeNull();
    expect(live.querySelector('.flag--stale')).toBeNull();
    expect(stale.textContent).not.toBe(live.textContent);
  });
});
