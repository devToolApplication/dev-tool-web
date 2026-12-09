import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PermissionService } from '@core/auth/permission.service';
import { ConfirmDialogService } from '@shared/ui/overlay/confirm-dialog/confirm-dialog.service';
import { TRADE_BOT_REALTIME } from '../../../../core/integrations/stomp/realtime-client';
import { AiJobsApiService } from '../../api/ai-jobs-api.service';
import { toAiJob } from '../../models/ai-job/ai-job.mapper';
import { AiJobsStore } from '../../stores/ai-jobs.store';
import { FakeRealtime } from '../../testing/fake-realtime';
import { TradeBotModule } from '../../trade-bot.module';
import { AiJobButtonComponent } from './ai-job-button.component';

const job = (status: string) =>
  toAiJob({ id: 'aij_1', type: 'REVIEW_RUN', target: { runId: 'r1' }, targetKey: 'REVIEW_RUN:r1', status, limits: { apiCalls: 60, backtests: 0 }, usage: { apiCalls: 12, backtests: 0 }, createdAt: 'x', startedAt: new Date().toISOString() });

describe('AiJobButtonComponent', () => {
  let fixture: ComponentFixture<AiJobButtonComponent>;
  let perms: { has: ReturnType<typeof vi.fn> };
  let confirm: { confirm: ReturnType<typeof vi.fn> };
  let api: { createJob: ReturnType<typeof vi.fn>; getJob: ReturnType<typeof vi.fn>; stopJob: ReturnType<typeof vi.fn> };

  function create(): void {
    fixture = TestBed.createComponent(AiJobButtonComponent);
    fixture.componentRef.setInput('type', 'REVIEW_RUN');
    fixture.componentRef.setInput('target', { runId: 'r1' });
    fixture.detectChanges();
  }
  const el = (): HTMLElement => fixture.nativeElement;

  beforeEach(() => {
    perms = { has: vi.fn().mockReturnValue(true) };
    confirm = { confirm: vi.fn().mockResolvedValue(true) };
    api = { createJob: vi.fn(), getJob: vi.fn(), stopJob: vi.fn() };
    TestBed.configureTestingModule({
      imports: [TradeBotModule],
      providers: [
        provideRouter([]),
        { provide: PermissionService, useValue: perms },
        { provide: ConfirmDialogService, useValue: confirm },
        { provide: AiJobsApiService, useValue: api },
        { provide: TRADE_BOT_REALTIME, useValue: new FakeRealtime() },
      ],
    });
  });

  it('OPERATOR: chưa có job → nút AI', () => {
    create();
    expect(el().querySelector('app-button')).not.toBeNull();
    expect(el().textContent).toContain('✦');
  });

  it('VIEWER: không có nút AI', () => {
    perms.has.mockReturnValue(false);
    create();
    expect(el().querySelector('app-button')).toBeNull();
  });

  it('VIEWER vẫn thấy chip khi có job đang chạy', () => {
    perms.has.mockReturnValue(false);
    const store = TestBed.inject(AiJobsStore);
    api.createJob.mockReturnValue({ subscribe: (o: { next: (v: unknown) => void }) => o.next(job('RUNNING')) });
    store.startJob('REVIEW_RUN', { runId: 'r1' });
    create();
    expect(el().querySelector('tb-ai-job-status-chip')).not.toBeNull();
    expect(el().querySelector('app-button')).toBeNull();
  });

  it('showStopInline + job RUNNING → nút Dừng; xác nhận → stopJob, chip chỉ đổi khi server trả', async () => {
    const store = TestBed.inject(AiJobsStore);
    api.createJob.mockReturnValue({ subscribe: (o: { next: (v: unknown) => void }) => o.next(job('RUNNING')) });
    store.startJob('REVIEW_RUN', { runId: 'r1' });
    api.stopJob.mockReturnValue({ subscribe: () => undefined });
    create();
    fixture.componentRef.setInput('showStopInline', true);
    fixture.detectChanges();
    const stop = el().querySelector('app-button button') as HTMLButtonElement;
    expect(stop).not.toBeNull();
    stop.click();
    await fixture.whenStable();
    expect(confirm.confirm).toHaveBeenCalled();
    expect(api.stopJob).toHaveBeenCalledWith('aij_1');
    expect(store.jobFor('REVIEW_RUN:r1')()?.status).toBe('RUNNING');
  });

  it('bấm nút AI tạo job', () => {
    api.createJob.mockReturnValue({ subscribe: () => undefined });
    create();
    (el().querySelector('app-button button') as HTMLButtonElement).click();
    expect(api.createJob).toHaveBeenCalledWith({ type: 'REVIEW_RUN', target: { runId: 'r1' }, note: null });
  });

  it('DRAFT_RULE cần TRADE_BOT_CONFIG_WRITE', () => {
    perms.has.mockImplementation((p: string) => p === 'TRADE_BOT_RUNTIME_OPERATE');
    fixture = TestBed.createComponent(AiJobButtonComponent);
    fixture.componentRef.setInput('type', 'DRAFT_RULE');
    fixture.componentRef.setInput('target', { kind: 'X', description: 'd' });
    fixture.detectChanges();
    expect(el().querySelector('app-button')).toBeNull();
  });
});
