import { describe, expect, it, vi } from 'vitest';
import { render } from '../../testing/render';
import type { AiJob } from '../../models/ai-job/ai-job.model';
import { AiJobPopoverComponent } from './ai-job-popover.component';

const job = { id: 'j9', type: 'REVIEW_RUN', target: { runId: 'r' }, targetKey: 'k', note: null, status: 'RUNNING', limits: { apiCalls: 10, backtests: 2 }, usage: { apiCalls: 1, backtests: 0 }, lastStep: 'Đọc trades', errorCode: null, errorMessage: null, resultLinks: [], createdBy: 'an', createdAt: '', startedAt: null, finishedAt: null } as AiJob;

describe('AiJobPopoverComponent', () => {
  it('hiện bước gần nhất, người tạo và liên kết xem log', () => {
    const { el } = render(AiJobPopoverComponent, { job });
    expect(el.textContent).toContain('Đọc trades');
    expect(el.textContent).toContain('an');
    expect(el.querySelector('a.pop__link')?.getAttribute('href')).toContain('j9');
  });
  it('nút Dừng chỉ hiện khi canStop; bấm liên kết phát viewLog', () => {
    expect(render(AiJobPopoverComponent, { job, canStop: false }).el.querySelector('app-button')).toBeNull();
    const r = render(AiJobPopoverComponent, { job, canStop: true });
    expect(r.el.querySelector('app-button')).not.toBeNull();
    const fn = vi.fn();
    r.c.viewLog.subscribe(fn);
    (r.el.querySelector('a.pop__link') as HTMLElement).click();
    expect(fn).toHaveBeenCalled();
  });
});
