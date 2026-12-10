import { TestBed } from '@angular/core/testing';
import { Subject } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { PermissionService } from '@core/auth/permission.service';
import { TRADE_BOT_REALTIME } from '../../../../../core/integrations/stomp/realtime-client';
import type { AiJob } from '../../../models/ai-job/ai-job.model';
import { FakeRealtime } from '../../../testing/fake-realtime';
import { AiJobsStore } from '../../../stores/ai-jobs.store';
import { TradeBotModule } from '../../../trade-bot.module';
import { AiDraftDialogComponent } from './ai-draft-dialog.component';

function setup() {
  TestBed.resetTestingModule();
  const finished$ = new Subject<AiJob>();
  const jobs = { startJob: vi.fn(), jobFor: () => () => null, isStarting: () => () => false, finished$: finished$.asObservable() };
  TestBed.configureTestingModule({
    imports: [TradeBotModule],
    providers: [{ provide: PermissionService, useValue: { has: () => true } }, { provide: TRADE_BOT_REALTIME, useValue: new FakeRealtime() }, { provide: AiJobsStore, useValue: jobs }],
  });
  const f = TestBed.createComponent(AiDraftDialogComponent);
  f.componentRef.setInput('visible', true);
  f.detectChanges();
  const c = f.componentInstance as unknown as { description: { set(v: string): void }; canStart(): boolean; start(): void };
  return { f, c, jobs, finished$ };
}
const job = (over: Partial<AiJob>): AiJob => ({ id: 'j', type: 'DRAFT_RULE', target: {}, targetKey: '', note: null, status: 'SUCCEEDED', limits: { apiCalls: 0, backtests: 0 }, usage: { apiCalls: 0, backtests: 0 }, lastStep: null, resultLinks: [{ kind: 'RULE_DRAFT', ref: 'AI_DRAFT_1' }], errorCode: null, errorMessage: null, createdBy: null, createdAt: '', startedAt: null, finishedAt: null, ...over });

describe('AiDraftDialogComponent', () => {
  it('mô tả 10 ký tự → không bắt đầu được; đủ 20 ký tự → bắt đầu DRAFT_RULE', () => {
    const { c, jobs } = setup();
    c.description.set('x'.repeat(10));
    expect(c.canStart()).toBe(false);
    c.start();
    expect(jobs.startJob).not.toHaveBeenCalled();
    c.description.set('x'.repeat(25));
    expect(c.canStart()).toBe(true);
    c.start();
    expect(jobs.startJob).toHaveBeenCalledWith('DRAFT_RULE', expect.objectContaining({ kind: 'RULE', description: 'x'.repeat(25) }));
  });

  it('job DRAFT_RULE của chính mô tả này xong → created phát mã bản nháp; job khác thì bỏ qua', () => {
    const { f, c, finished$ } = setup();
    const created = vi.fn();
    f.componentInstance.created.subscribe(created);
    c.description.set('y'.repeat(25));
    c.start();
    const key = (c as unknown as { key(): string }).key();
    finished$.next(job({ targetKey: 'OTHER' }));
    expect(created).not.toHaveBeenCalled();
    finished$.next(job({ targetKey: key }));
    expect(created).toHaveBeenCalledWith('AI_DRAFT_1');
  });
});
