import { describe, expect, it } from 'vitest';
import { render } from '../../../testing/render';
import { SignalsFallbackBannerComponent } from './fallback-banner.component';

describe('SignalsFallbackBannerComponent', () => {
  it('hiện cảnh báo dự phòng khi mất kết nối realtime', () => {
    expect(render(SignalsFallbackBannerComponent).el.querySelector('app-alert')).not.toBeNull();
  });
});
