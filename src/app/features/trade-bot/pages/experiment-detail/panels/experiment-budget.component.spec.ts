import { describe, expect, it, vi } from 'vitest';
import type { AiJob } from '../../../models/ai-job/ai-job.model';
import type { ExperimentDetail } from '../../../models/experiment/experiment.model';
import { render } from '../../../testing/render';
import { ExperimentBudgetComponent } from './experiment-budget.component';

const exp = { id: 'e1', budget: { used: 12, maxRuns: 50, maxConcurrent: 2 }, runsSummary: { pass: 3, running: 1, total: 12 } } as unknown as ExperimentDetail;
const job = (status: string) => ({ id: 'j1', status, type: 'EXPLORE_IDEA', usage: { apiCalls: 4, backtests: 2 }, limits: { apiCalls: 40, backtests: 20 }, startedAt: null }) as unknown as AiJob;

describe('ExperimentBudgetComponent', () => {
  it('hiện ngân sách đã dùng và số run đạt', () => {
    const { el } = render(ExperimentBudgetComponent, { experiment: exp });
    expect(el.textContent).toContain('12 / 50');
    expect(el.textContent).toContain('3 / 12');
    expect(el.querySelector('tb-ai-job-status-chip')).toBeNull();
  });
  it('có job đang chạy → hiện mức dùng và nút Dừng; bấm phát stop kèm id job', () => {
    const r = render(ExperimentBudgetComponent, { experiment: exp, job: job('RUNNING') });
    expect(r.el.textContent).toContain('4 / 40');
    const fn = vi.fn();
    r.c.stop.subscribe(fn);
    (r.el.querySelector('.job app-button button') as HTMLElement).click();
    expect(fn).toHaveBeenCalledWith('j1');
  });
  it('job đã xong → không còn nút Dừng', () => {
    expect(render(ExperimentBudgetComponent, { experiment: exp, job: job('SUCCEEDED') }).el.querySelector('.job app-button')).toBeNull();
  });
});
