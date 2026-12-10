import { describe, expect, it } from 'vitest';
import { PermissionService } from '@core/auth/permission.service';
import { TRADE_BOT_REALTIME } from '../../../../../core/integrations/stomp/realtime-client';
import { FakeRealtime } from '../../../testing/fake-realtime';
import { render } from '../../../testing/render';
import { CompareAiComponent } from './ai-compare.component';

const providers = [{ provide: PermissionService, useValue: { has: () => true } }, { provide: TRADE_BOT_REALTIME, useValue: new FakeRealtime() }];

describe('CompareAiComponent', () => {
  it('chưa có nhận xét → hiện gợi ý; có nút nhờ AI so sánh', () => {
    const { el } = render(CompareAiComponent, { runA: 'r1', runB: 'r2' }, providers);
    expect(el.querySelector('.hint')).not.toBeNull();
    expect(el.querySelector('.ai')).toBeNull();
    expect(el.querySelector('tb-ai-job-button')).not.toBeNull();
  });
  it('có nhận xét → hiện nội dung markdown thay cho gợi ý', () => {
    const { el } = render(CompareAiComponent, { runA: 'r1', runB: 'r2', markdown: 'B **tốt hơn** A' }, providers);
    expect(el.querySelector('.hint')).toBeNull();
    expect(el.querySelector('.ai strong')?.textContent).toBe('tốt hơn');
  });
});
