import { TestBed } from '@angular/core/testing';
import { Subject } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { PermissionService } from '@core/auth/permission.service';
import { TRADE_BOT_REALTIME } from '../../../../core/integrations/stomp/realtime-client';
import { targetKey } from '../../models/ai-job/ai-job-target';
import type { AiJob } from '../../models/ai-job/ai-job.model';
import { AiJobsStore } from '../../stores/ai-jobs.store';
import { FakeRealtime } from '../../testing/fake-realtime';
import { TradeBotModule } from '../../trade-bot.module';
import { AiDraftComponent } from './ai-draft.component';

function setup() {
  TestBed.resetTestingModule();
  const finished$ = new Subject<AiJob>();
  const jobs = { startJob: vi.fn(), jobFor: () => () => null, isStarting: () => () => false, finished$: finished$.asObservable() };
  TestBed.configureTestingModule({
    imports: [TradeBotModule],
    providers: [{ provide: PermissionService, useValue: { has: () => true } }, { provide: TRADE_BOT_REALTIME, useValue: new FakeRealtime() }, { provide: AiJobsStore, useValue: jobs }],
  });
  const f = TestBed.createComponent(AiDraftComponent);
  f.componentRef.setInput('visible', true);
  f.detectChanges();
  return { f, c: f.componentInstance as unknown as { onSubmitted(r: unknown): void }, jobs, finished$ };
}
const req = { kind: 'RULE' as const, description: 'y'.repeat(25), baseRef: null };
const job = (targetKey: string): AiJob => ({ id: 'j', type: 'DRAFT_RULE', target: {}, targetKey, note: null, status: 'SUCCEEDED', limits: { apiCalls: 0, backtests: 0 }, usage: { apiCalls: 0, backtests: 0 }, lastStep: null, resultLinks: [{ kind: 'RULE_DRAFT', ref: 'AI_DRAFT_1' }], errorCode: null, errorMessage: null, createdBy: null, createdAt: '', startedAt: null, finishedAt: null });

describe('AiDraftComponent', () => {
  it('nhận yêu cầu từ hộp thoại → bắt đầu job DRAFT_RULE', () => {
    const { c, jobs } = setup();
    c.onSubmitted(req);
    expect(jobs.startJob).toHaveBeenCalledWith('DRAFT_RULE', req);
  });

  it('job của chính yêu cầu này xong → created phát mã; job khác bị bỏ qua', () => {
    const { f, c, finished$ } = setup();
    const created = vi.fn();
    f.componentInstance.created.subscribe(created);
    c.onSubmitted(req);
    finished$.next(job('OTHER'));
    expect(created).not.toHaveBeenCalled();
    finished$.next(job(targetKey('DRAFT_RULE', req)));
    expect(created).toHaveBeenCalledWith('AI_DRAFT_1');
  });
});
