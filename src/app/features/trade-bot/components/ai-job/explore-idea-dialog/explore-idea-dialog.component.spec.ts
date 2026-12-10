import { TestBed } from '@angular/core/testing';
import { Subject } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { PermissionService } from '@core/auth/permission.service';
import { TRADE_BOT_REALTIME } from '../../../../../core/integrations/stomp/realtime-client';
import type { AiJob } from '../../../models/ai-job/ai-job.model';
import { AiJobsStore } from '../../../stores/ai-jobs.store';
import { FakeRealtime } from '../../../testing/fake-realtime';
import { TradeBotModule } from '../../../trade-bot.module';
import { ExploreIdeaDialogComponent } from './explore-idea-dialog.component';

type Internals = { idea: { set(v: string): void }; budget: { set(v: number | null): void }; canStart(): boolean; budgetError(): string | null; start(): void; key(): string };

function setup() {
  TestBed.resetTestingModule();
  const finished$ = new Subject<AiJob>();
  const jobs = { startJob: vi.fn(), jobFor: () => () => null, isStarting: () => () => false, finished$: finished$.asObservable() };
  TestBed.configureTestingModule({
    imports: [TradeBotModule],
    providers: [{ provide: PermissionService, useValue: { has: () => true } }, { provide: TRADE_BOT_REALTIME, useValue: new FakeRealtime() }, { provide: AiJobsStore, useValue: jobs }],
  });
  const f = TestBed.createComponent(ExploreIdeaDialogComponent);
  f.componentRef.setInput('visible', true);
  f.detectChanges();
  return { f, c: f.componentInstance as unknown as Internals, jobs, finished$ };
}
const job = (targetKey: string): AiJob => ({ id: 'j', type: 'EXPLORE_IDEA', target: {}, targetKey, note: null, status: 'SUCCEEDED', limits: { apiCalls: 0, backtests: 0 }, usage: { apiCalls: 0, backtests: 0 }, lastStep: null, resultLinks: [{ kind: 'EXPERIMENT', ref: 'exp_9' }], errorCode: null, errorMessage: null, createdBy: null, createdAt: '', startedAt: null, finishedAt: null });

describe('ExploreIdeaDialogComponent', () => {
  it('ngân sách mặc định 50; 0 hoặc 201 → lỗi và không bắt đầu', () => {
    const { c, jobs } = setup();
    c.idea.set('Bán tại kháng cự');
    expect(c.canStart()).toBe(true);
    c.budget.set(0);
    expect(c.budgetError()).toBe('tradeBot.exploreIdea.budgetRange');
    expect(c.canStart()).toBe(false);
    c.budget.set(201);
    c.start();
    expect(jobs.startJob).not.toHaveBeenCalled();
  });

  it('thiếu ý tưởng → không bắt đầu; đủ thì gửi EXPLORE_IDEA kèm universe tách theo dấu phẩy', () => {
    const { c, jobs } = setup();
    expect(c.canStart()).toBe(false);
    c.idea.set('  Ý tưởng mới  ');
    c.start();
    expect(jobs.startJob).toHaveBeenCalledWith('EXPLORE_IDEA', expect.objectContaining({ idea: 'Ý tưởng mới', budget: 50, universe: [] }));
  });

  it('job xong → created phát mã phiên từ resultLinks; job khác bị bỏ qua', () => {
    const { f, c, finished$ } = setup();
    const created = vi.fn();
    f.componentInstance.created.subscribe(created);
    c.idea.set('Ý tưởng để chạy thử');
    c.start();
    finished$.next(job('OTHER'));
    expect(created).not.toHaveBeenCalled();
    finished$.next(job(c.key()));
    expect(created).toHaveBeenCalledWith('exp_9');
  });
});
