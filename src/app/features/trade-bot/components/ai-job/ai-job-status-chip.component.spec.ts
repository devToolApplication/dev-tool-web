import { describe, expect, it, vi } from 'vitest';
import { render } from '../../testing/render';
import type { AiJob } from '../../models/ai-job/ai-job.model';
import { AiJobStatusChipComponent } from './ai-job-status-chip.component';

const job = (status: string, startedAt: string | null = null) => ({ id: 'j', type: 'REVIEW_RUN', target: {}, targetKey: 'k', note: null, status, limits: { apiCalls: 10, backtests: 2 }, usage: { apiCalls: 3, backtests: 1 }, lastStep: null, errorCode: null, errorMessage: null, resultLinks: [], createdBy: null, createdAt: '', startedAt, finishedAt: null }) as AiJob;

describe('AiJobStatusChipComponent', () => {
  it('đang chạy → chip có chấm và hiện mức dùng; xong → không có chấm', () => {
    const running = render(AiJobStatusChipComponent, { job: job('RUNNING', new Date().toISOString()) });
    const done = render(AiJobStatusChipComponent, { job: job('SUCCEEDED') });
    expect(running.el.textContent).toContain('3');
    expect(running.el.textContent?.length).toBeGreaterThan(done.el.textContent?.length ?? 0);
  });
  it('bấm chip phát open', () => {
    const r = render(AiJobStatusChipComponent, { job: job('RUNNING') });
    const fn = vi.fn();
    r.c.open.subscribe(fn);
    (r.el.querySelector('button') as HTMLElement).click();
    expect(fn).toHaveBeenCalled();
  });
});
