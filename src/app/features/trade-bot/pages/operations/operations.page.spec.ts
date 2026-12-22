import { BreakpointObserver } from '@angular/cdk/layout';
import { NOTIFICATION_SOCKET } from '@core/integrations/notification-socket/notification-socket';
import { fakeNotificationSocket } from '../../testing/fake-notification-socket';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { PermissionService } from '@core/auth/permission.service';
import { ConfirmDialogService } from '@shared/ui/overlay/confirm-dialog/confirm-dialog.service';
import { TRADE_BOT_REALTIME } from '../../../../core/integrations/stomp/realtime-client';
import { AiJobsApiService } from '../../api/ai-jobs-api.service';
import { OpsApiService } from '../../api/ops-api.service';
import type { OpsOverview } from '../../models/ops/ops.model';
import { FakeRealtime } from '../../testing/fake-realtime';
import { TradeBotModule } from '../../trade-bot.module';
import { OperationsPage } from './operations.page';

const overview = (o: Partial<OpsOverview> = {}): OpsOverview => ({
  updatedAt: Date.UTC(2026, 11, 9, 18, 40, 12),
  issues: [{ severity: 'error', area: 'sync', message: 'DOGEUSDT lỗi' }, { severity: 'warning', area: 'websocket', message: 'ADAUSDT chậm' }],
  websocket: { state: 'SLOW', connections: 3, streams: 24, reconnects24h: 4, latencyP95Ms: 420, staleSymbols: ['ADAUSDT'] },
  sync: { lastSyncAt: Date.UTC(2026, 11, 9, 18, 39, 0), failing: [{ symbol: 'DOGEUSDT', error: 'HTTP 429' }], weightUsed: 1480, weightLimit: 2400, rateLimit429: 2, rateLimit418: 0 },
  backfill: [{ symbol: 'XRPUSDT', monthsDone: 21, monthsTotal: 30 }],
  queue: [
    { runId: 'run_q1', position: 1, setupCode: 'SELL_RES_REJECT', status: 'RUNNING', createdBy: 'ai-agent', byAi: true, etaSec: 95 },
    { runId: 'run_q3', position: 2, setupCode: 'BRK_RETEST', status: 'QUEUED', createdBy: 'lamld', byAi: false, etaSec: 420 },
  ],
  recentFailed: [{ runId: 'run_f1', setupCode: 'BRK_RETEST', errorMessage: 'Thiếu dữ liệu nến', at: 1 }],
  wsLatencySeries: [{ time: 1, value: 200 }, { time: 2, value: 260 }],
  weightSeries: [{ time: 1, value: 900 }, { time: 2, value: 1000 }],
  rateLimitEvents: [],
  sectionErrors: {},
  ...o,
});

function setup(perms: string[], data: OpsOverview, confirmResult = true) {
  // ThemeService (qua app-line-chart) đọc matchMedia; jsdom không có.
  if (typeof window.matchMedia !== 'function') {
    Object.defineProperty(window, 'matchMedia', { writable: true, value: (q: string) => ({ matches: false, media: q, addEventListener: () => undefined, removeEventListener: () => undefined, addListener: () => undefined, removeListener: () => undefined }) });
  }
  TestBed.resetTestingModule();
  const api = { getOverview: vi.fn().mockReturnValue(of(data)), cancelRun: vi.fn().mockReturnValue(of(undefined)) };
  const confirm = { confirm: vi.fn().mockResolvedValue(confirmResult) };
  TestBed.configureTestingModule({
    imports: [TradeBotModule],
    providers: [
      provideRouter([]),
      { provide: PermissionService, useValue: { has: (p: string) => perms.includes(p) } },
      { provide: TRADE_BOT_REALTIME, useValue: new FakeRealtime() },
      { provide: NOTIFICATION_SOCKET, useValue: fakeNotificationSocket() },
      { provide: OpsApiService, useValue: api },
      { provide: AiJobsApiService, useValue: { searchJobs: () => of({ items: [], page: 0, size: 20, totalElements: 0, totalPages: 0, counts: null }) } },
      { provide: ConfirmDialogService, useValue: confirm },
      { provide: BreakpointObserver, useValue: { observe: () => of({ matches: false, breakpoints: {} }) } },
    ],
  });
  const f = TestBed.createComponent(OperationsPage);
  f.detectChanges();
  return { f, el: f.nativeElement as HTMLElement, api, confirm };
}

const OPERATOR = ['TRADE_BOT_READ', 'TRADE_BOT_RUNTIME_OPERATE'];
const VIEWER = ['TRADE_BOT_READ'];

describe('OperationsPage', () => {
  it('băng tổng: Cần xử lý 2 việc · 1 lỗi, 1 cảnh báo; giờ cập nhật; bấm mở danh sách', () => {
    const { f, el } = setup(OPERATOR, overview());
    const sum = el.querySelector('tb-ops-summary') as HTMLElement;
    expect(sum.textContent).toContain('Cần xử lý 2 · 1 lỗi, 1 cảnh báo');
    expect(sum.textContent).toContain('18:40:12');
    expect(sum.textContent).not.toContain('ADAUSDT chậm');
    (sum.querySelector('button') as HTMLButtonElement).click();
    f.detectChanges();
    expect(sum.textContent).toContain('ADAUSDT chậm');
  });

  it('khối Đồng bộ lỗi riêng: hiện error-state, khối Websocket và Backfill vẫn có dữ liệu', () => {
    const { el } = setup(OPERATOR, overview({ sync: null, sectionErrors: { sync: 'Binance không phản hồi' } }));
    expect(el.querySelector('tb-ops-sync app-error-state')?.textContent).toContain('Binance không phản hồi');
    expect(el.querySelector('tb-ops-websocket app-error-state')).toBeNull();
    expect(el.querySelector('tb-ops-websocket')?.textContent).toContain('420 ms');
    expect(el.querySelector('tb-ops-backfill')?.textContent).toContain('XRPUSDT');
  });

  it('hàng đợi: lọc Của AI có số; Huỷ có xác nhận rồi gọi cancelRun', async () => {
    const { f, el, api, confirm } = setup(OPERATOR, overview());
    const q = el.querySelector('tb-ops-backtest-queue') as HTMLElement;
    expect(q.textContent).toContain('Của AI 1');
    expect(q.textContent).toContain('Của tôi 1');
    const cancel = [...q.querySelectorAll('button')].find((b) => b.textContent?.trim() === 'Huỷ') as HTMLButtonElement;
    cancel.click();
    await f.whenStable();
    expect(confirm.confirm).toHaveBeenCalled();
    expect(api.cancelRun).toHaveBeenCalled();
  });

  it('không xác nhận thì không gọi cancelRun', async () => {
    const { f, el, api } = setup(OPERATOR, overview(), false);
    ([...el.querySelectorAll('tb-ops-backtest-queue button')].find((b) => b.textContent?.trim() === 'Huỷ') as HTMLButtonElement).click();
    await f.whenStable();
    expect(api.cancelRun).not.toHaveBeenCalled();
  });

  it('thiếu quyền vận hành: không có nút Huỷ', () => {
    const { el } = setup(VIEWER, overview());
    expect([...el.querySelectorAll('tb-ops-backtest-queue button')].some((b) => b.textContent?.trim() === 'Huỷ')).toBe(false);
  });

});
