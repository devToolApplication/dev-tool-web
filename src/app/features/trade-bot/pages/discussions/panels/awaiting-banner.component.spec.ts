import { describe, expect, it } from 'vitest';
import { PermissionService } from '@core/auth/permission.service';
import { TRADE_BOT_REALTIME } from '../../../../../core/integrations/stomp/realtime-client';
import { FakeRealtime } from '../../../testing/fake-realtime';
import { render } from '../../../testing/render';
import { AwaitingBannerComponent } from './awaiting-banner.component';

const providers = [{ provide: PermissionService, useValue: { has: () => true } }, { provide: TRADE_BOT_REALTIME, useValue: new FakeRealtime() }];

describe('AwaitingBannerComponent', () => {
  it('không có luồng chờ → không hiện gì', () => {
    expect(render(AwaitingBannerComponent, { count: 0, canOperate: true }, providers).el.querySelector('.banner')).toBeNull();
  });
  it('có luồng chờ và có quyền → hiện số kèm nút gửi tất cả cho AI', () => {
    const { el } = render(AwaitingBannerComponent, { count: 4, canOperate: true }, providers);
    expect(el.querySelector('.num')?.textContent).toBe('4');
    expect(el.querySelector('tb-ai-job-button')).not.toBeNull();
  });
  it('có luồng chờ nhưng không có quyền → chỉ hiện số, không có nút', () => {
    const { el } = render(AwaitingBannerComponent, { count: 4, canOperate: false }, providers);
    expect(el.querySelector('.num')?.textContent).toBe('4');
    expect(el.querySelector('tb-ai-job-button')).toBeNull();
  });
});
