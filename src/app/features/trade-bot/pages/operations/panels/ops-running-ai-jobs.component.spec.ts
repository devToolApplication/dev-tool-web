import { describe, expect, it, vi } from 'vitest';
import type { AiJob } from '../../../models/ai-job/ai-job.model';
import { render } from '../../../testing/render';
import { OpsRunningAiJobsComponent } from './ops-running-ai-jobs.component';

const job = (id: string) => ({ id, type: 'REVIEW_RUN', usage: { apiCalls: 2, backtests: 0 }, limits: { apiCalls: 10, backtests: 1 } }) as unknown as AiJob;

describe('OpsRunningAiJobsComponent', () => {
  it('mỗi job một dòng có liên kết chi tiết và mức dùng', () => {
    const { el } = render(OpsRunningAiJobsComponent, { jobs: [job('j1'), job('j2')] });
    expect(el.querySelectorAll('li').length).toBe(2);
    expect(el.querySelector('a.name')?.getAttribute('href')).toContain('j1');
    expect(el.textContent).toContain('2 / 10');
  });
  it('nút Dừng chỉ có khi có quyền; bấm phát stop kèm id job', () => {
    expect(render(OpsRunningAiJobsComponent, { jobs: [job('j1')], canOperate: false }).el.querySelector('li app-button')).toBeNull();
    const r = render(OpsRunningAiJobsComponent, { jobs: [job('j1')], canOperate: true });
    const fn = vi.fn();
    r.c.stop.subscribe(fn);
    (r.el.querySelector('li app-button button') as HTMLElement).click();
    expect(fn).toHaveBeenCalledWith('j1');
  });
});
