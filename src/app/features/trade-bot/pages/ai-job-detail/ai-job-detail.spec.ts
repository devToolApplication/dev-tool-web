import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { NEVER, of } from 'rxjs';
import { describe, expect, it } from 'vitest';
import { PermissionService } from '@core/auth/permission.service';
import { TRADE_BOT_REALTIME } from '../../../../core/integrations/stomp/realtime-client';
import { AiJobsApiService } from '../../api/ai-jobs-api.service';
import { toAiJob, toAiJobCall } from '../../models/ai-job/ai-job.mapper';
import { FakeRealtime } from '../../testing/fake-realtime';
import { TradeBotModule } from '../../trade-bot.module';
import { AiJobDetailPage } from './ai-job-detail.page';
import { CallLogComponent } from './panels/call-log.component';

const job = (status: string) => toAiJob({ id: 'j1', type: 'REPLY_THREADS', target: { scope: 'ALL_AWAITING' }, status, limits: { apiCalls: 60, backtests: 10 }, usage: { apiCalls: 50, backtests: 2 }, createdBy: { name: 'lamld' }, createdAt: '2026-01-01T00:00:00Z', startedAt: '2026-01-01T00:00:00Z' });
const calls = [
  toAiJobCall({ seq: 1, at: '2026-01-01T00:00:00Z', method: 'GET', path: '/v1/runs/r1', status: 200, elapsedMs: 10, summary: 'OK' }),
  toAiJobCall({ seq: 2, at: '2026-01-01T00:00:01Z', method: 'POST', path: '/v1/setups/S/versions', status: 403, elapsedMs: 4, summary: 'Bị chặn', rejected: { code: 'FORBIDDEN_ACTION', reason: 'AI không được tạo phiên bản' } }),
];

function page(status: string, has: (p: string) => boolean) {
  TestBed.resetTestingModule();
  TestBed.configureTestingModule({
    imports: [TradeBotModule],
    providers: [
      provideRouter([]),
      { provide: PermissionService, useValue: { has } },
      { provide: TRADE_BOT_REALTIME, useValue: new FakeRealtime() },
      { provide: ActivatedRoute, useValue: { paramMap: of(convertToParamMap({ id: 'j1' })), queryParamMap: NEVER, snapshot: { paramMap: convertToParamMap({ id: 'j1' }) } } },
      {
        provide: AiJobsApiService,
        useValue: {
          getJob: () => of(job(status)),
          listCalls: () => of({ items: calls, page: 0, size: 50, totalElements: 2, totalPages: 1, counts: null }),
          searchJobs: () => of({ items: [], page: 0, size: 6, totalElements: 0, totalPages: 0, counts: null }),
          stopJob: () => of(job('STOPPED')),
        },
      },
    ],
  });
  const f = TestBed.createComponent(AiJobDetailPage);
  f.detectChanges();
  return f.nativeElement as HTMLElement;
}
const stopBtn = (el: HTMLElement) => [...el.querySelectorAll('button')].find((b) => b.textContent?.includes('Dừng'));

describe('AiJobDetailPage', () => {
  it('lời gọi bị chặn: dòng có lớp danger và hiện mã + lý do', () => {
    const el = page('RUNNING', () => true);
    const rejectedRow = [...el.querySelectorAll('.tbl__body .tbl__row')].find((r) => r.textContent?.includes('/v1/setups/S/versions'));
    expect(rejectedRow?.className).toContain('is-danger');
    expect(rejectedRow?.textContent).toContain('FORBIDDEN_ACTION');
    expect(rejectedRow?.textContent).toContain('AI không được tạo phiên bản');
    expect(el.querySelector('tb-job-result')?.textContent).toContain('Bị chặn (1)');
  });

  it('có quyền + đang chạy → có nút Dừng; VIEWER → không có', () => {
    expect(stopBtn(page('RUNNING', () => true))).toBeDefined();
    expect(stopBtn(page('RUNNING', () => false))).toBeUndefined();
  });

  it('job đã xong → không có nút Dừng dù có quyền; thanh ngân sách hiện lời gọi và backtest', () => {
    const el = page('SUCCEEDED', () => true);
    expect(stopBtn(el)).toBeUndefined();
    expect(el.textContent).toContain('50/60');
    expect(el.textContent).toContain('2/10');
  });
});

describe('CallLogComponent', () => {
  it('không có lời gọi → trạng thái trống', () => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ imports: [TradeBotModule], providers: [provideRouter([])] });
    const f = TestBed.createComponent(CallLogComponent);
    f.detectChanges();
    expect(f.nativeElement.querySelector('app-empty-state, .tbl__empty')).not.toBeNull();
  });
});
