import { TestBed } from '@angular/core/testing';
import { NOTIFICATION_SOCKET } from '@core/integrations/notification-socket/notification-socket';
import { fakeNotificationSocket } from '../../testing/fake-notification-socket';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { BehaviorSubject, of } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LINE_CHART_ADAPTER_FACTORY } from '@shared/ui/patterns/line-chart/line-chart.component';
import { PermissionService } from '@core/auth/permission.service';
import { TRADE_BOT_REALTIME } from '../../../../core/integrations/stomp/realtime-client';
import { ReviewsApiService } from '../../api/reviews-api.service';
import { RunsApiService } from '../../api/runs-api.service';
import { ThreadsApiService } from '../../api/threads-api.service';
import { toThread } from '../../models/thread/thread.mapper';
import { toLossAnalysis, toRun, toRunMetrics } from '../../models/run/run.mapper';
import { FakeRealtime } from '../../testing/fake-realtime';
import { TradeBotModule } from '../../trade-bot.module';
import { RunCompactHeaderComponent } from './panels/run-compact-header.component';
import { RunHeaderComponent } from './panels/run-header.component';
import { RunReportPage } from './run-report.page';
import { StickySentinelDirective } from './sticky-sentinel.directive';
import { LossAnalysisTabComponent, isDangerGroup } from './tabs/loss-analysis-tab.component';
import { RunMetricsTabComponent } from './tabs/metrics-tab.component';
import { RunInstrumentsTabComponent } from './tabs/instruments-tab.component';

const done = (over: Record<string, unknown> = {}) =>
  toRun({
    runId: 'r1', setupCode: 'S', version: 3, mode: 'WALK_FORWARD', status: 'DONE', pass: true, instrumentCount: 12, paramSetCount: 48,
    summary: { cagrPct: 20, maxDrawdownPct: 10, profitableInstrumentsPct: 70, totalTrades: 300, expectancyR: 0.2, paramStability: 0.8 },
    checks: [{ key: 'cagrPct', value: 20, threshold: 15, op: 'GTE' }], ...over,
  });

const noopChart = { setSeries() {}, setCompact() {}, applyPalette() {}, destroy() {} };
const base = (has: (p: string) => boolean = () => true) => [
  provideRouter([]),
  { provide: LINE_CHART_ADAPTER_FACTORY, useValue: () => noopChart },
  { provide: PermissionService, useValue: { has } },
  { provide: TRADE_BOT_REALTIME, useValue: new FakeRealtime() },
  { provide: NOTIFICATION_SOCKET, useValue: fakeNotificationSocket() },
];

describe('RunHeaderComponent', () => {
  function make(run = done(), has: (p: string) => boolean = () => true) {
    TestBed.configureTestingModule({ imports: [TradeBotModule], providers: base(has) });
    const f = TestBed.createComponent(RunHeaderComponent);
    f.componentRef.setInput('run', run);
    f.detectChanges();
    return f;
  }
  const btn = (f: ReturnType<typeof make>, text: string) =>
    [...(f.nativeElement as HTMLElement).querySelectorAll('button')].find((b) => b.textContent?.includes(text)) as HTMLButtonElement | undefined;

  it('tiêu đề là mã setup (link), có khung kết luận và dải số', () => {
    const el = make().nativeElement as HTMLElement;
    expect(el.querySelector('h1 a')?.getAttribute('href')).toBe('/trade-bot/setups/S');
    expect(el.querySelector('tb-verdict-box')).not.toBeNull();
    expect(el.querySelectorAll('app-stat-strip .stat').length).toBe(6);
  });

  it('run QUICK: nút Duyệt bị khoá và có lý do', () => {
    const f = make(done({ mode: 'QUICK' }));
    const b = btn(f, 'Duyệt');
    expect(b?.disabled).toBe(true);
    expect((f.componentInstance as any).blocked()).toContain('mode');
  });

  it('WALK_FORWARD đạt: Duyệt bật; bấm phát sự kiện', () => {
    const f = make();
    const fired = vi.fn();
    f.componentInstance.approve.subscribe(fired);
    const b = btn(f, 'Duyệt');
    expect(b?.disabled).toBe(false);
    b!.click();
    expect(fired).toHaveBeenCalled();
  });

  it('VIEWER: không có Duyệt, không có nút AI', () => {
    const f = make(done(), () => false);
    const text = (f.nativeElement as HTMLElement).textContent ?? '';
    expect(text).not.toContain('Duyệt…');
    expect(text).not.toContain('Review AI');
    expect(text).toContain('Báo cáo HTML');
  });

  it('đã có review → nhãn "Review lại"', () => {
    TestBed.configureTestingModule({ imports: [TradeBotModule], providers: base() });
    const f = TestBed.createComponent(RunHeaderComponent);
    f.componentRef.setInput('run', done());
    f.componentRef.setInput('hasReview', true);
    f.detectChanges();
    expect((f.nativeElement as HTMLElement).textContent).toContain('Review lại');
  });

  it('run đang chạy: không có thẻ chỉ số, nút báo cáo khoá', () => {
    const f = make(done({ status: 'RUNNING', pass: null, summary: null, checks: [] }));
    expect((f.nativeElement as HTMLElement).querySelector('app-stat-strip')).toBeNull();
    expect(btn(f, 'Báo cáo HTML')?.disabled).toBe(true);
  });
});

describe('RunCompactHeaderComponent', () => {
  it('shown → aria-hidden="false" và lớp hiện; ẩn → aria-hidden="true"', () => {
    TestBed.configureTestingModule({ imports: [TradeBotModule], providers: base() });
    const f = TestBed.createComponent(RunCompactHeaderComponent);
    f.componentRef.setInput('run', done());
    f.componentRef.setInput('shown', false);
    f.detectChanges();
    const bar = (f.nativeElement as HTMLElement).querySelector('.bar') as HTMLElement;
    expect(bar.getAttribute('aria-hidden')).toBe('true');
    expect(bar.classList.contains('bar--on')).toBe(false);
    f.componentRef.setInput('shown', true);
    f.detectChanges();
    expect(bar.getAttribute('aria-hidden')).toBe('false');
    expect(bar.classList.contains('bar--on')).toBe(true);
  });
});

describe('StickySentinelDirective', () => {
  let cb: (e: { isIntersecting: boolean }[]) => void;
  beforeEach(() => {
    vi.stubGlobal('IntersectionObserver', class { constructor(c: typeof cb) { cb = c; } observe() {} disconnect() {} });
  });
  afterEach(() => vi.unstubAllGlobals());

  it('phát visibleChange theo IntersectionObserver', () => {
    TestBed.configureTestingModule({ imports: [RunReportSentinelHost] });
    const f = TestBed.createComponent(RunReportSentinelHost);
    f.detectChanges();
    cb([{ isIntersecting: false }]);
    expect(f.componentInstance.seen).toEqual([false]);
    cb([{ isIntersecting: true }]);
    expect(f.componentInstance.seen).toEqual([false, true]);
  });
});

import { Component } from '@angular/core';
@Component({ standalone: true, imports: [StickySentinelDirective], template: `<div tbStickySentinel (visibleChange)="seen.push($event)"></div>` })
class RunReportSentinelHost { seen: boolean[] = []; }

describe('LossAnalysisTabComponent', () => {
  const analysis = toLossAnalysis({
    dimensions: {
      volRegime: [
        { value: 'HIGH', trades: 87, winRatePct: 27, avgR: -0.4, totalR: -38, pctOfLosses: 41 },
        { value: 'LOW', trades: 27, winRatePct: 52, avgR: 0.1, totalR: 5, pctOfLosses: 10 },
      ],
      exitReason: [{ value: 'SL', trades: 10, winRatePct: 0, avgR: -1, totalR: -10, pctOfLosses: 20 }],
    },
    findings: [{ dimension: 'volRegime', value: 'HIGH', trades: 87, avgR: -0.4, overallAvgR: 0.3 }],
  });

  it('isDangerGroup: R âm và ≥ 30% lệnh thua', () => {
    expect(isDangerGroup(analysis.dimensions[0].groups[0])).toBe(true);
    expect(isDangerGroup(analysis.dimensions[0].groups[1])).toBe(false);
  });

  it('nhóm kém tô is-danger; Xem lệnh và Comment phát đúng nhóm', () => {
    TestBed.configureTestingModule({ imports: [TradeBotModule], providers: base() });
    const f = TestBed.createComponent(LossAnalysisTabComponent);
    f.componentRef.setInput('analysis', analysis);
    f.detectChanges();
    const el = f.nativeElement as HTMLElement;
    expect(el.textContent).toContain('Phát hiện nổi bật');
    expect(el.querySelectorAll('.tbl__body .tbl__row.is-danger').length).toBe(1);
    const trades = vi.fn();
    const comment = vi.fn();
    f.componentInstance.viewTrades.subscribe(trades);
    f.componentInstance.comment.subscribe(comment);
    const row = el.querySelector('.tbl__body .tbl__row.is-danger') as HTMLElement;
    const button = (host: Element, label: string) => [...host.querySelectorAll('button')].find((element) => element.getAttribute('aria-label') === label);
    // BE không lọc được lệnh theo mức biến động nên không có nút "Xem lệnh".
    expect(button(row, 'Xem lệnh')).toBeUndefined();
    button(row, 'Comment')!.click();
    expect(comment).toHaveBeenCalledWith({ dimension: 'volRegime', bucket: 'HIGH' });
    button(el.querySelector('[data-dimension="exitReason"]')!, 'Xem lệnh')!.click();
    expect(trades).toHaveBeenCalledWith({ dimension: 'exitReason', bucket: 'SL' });
  });

  it('bằng chứng LOSS_GROUP tô nhóm được trỏ tới', () => {
    TestBed.configureTestingModule({ imports: [TradeBotModule], providers: base() });
    const f = TestBed.createComponent(LossAnalysisTabComponent);
    f.componentRef.setInput('analysis', analysis);
    f.componentRef.setInput('highlight', { dimension: 'volRegime', bucket: 'LOW' });
    f.detectChanges();
    const hi = (f.nativeElement as HTMLElement).querySelectorAll('.is-highlight');
    expect(hi.length).toBe(1);
    expect(hi[0].textContent).toContain('LOW');
  });

  it('đang tải / lỗi / rỗng', () => {
    TestBed.configureTestingModule({ imports: [TradeBotModule], providers: base() });
    const f = TestBed.createComponent(LossAnalysisTabComponent);
    f.componentRef.setInput('error', 'Hỏng rồi');
    f.detectChanges();
    expect((f.nativeElement as HTMLElement).textContent).toContain('Hỏng rồi');
  });
});

describe('RunMetricsTabComponent', () => {
  const metrics = toRunMetrics({
    curve: [{ t: '2026-01-01T00:00:00Z', equity: 100, drawdownPct: 0 }, { t: '2026-01-02T00:00:00Z', equity: 101, drawdownPct: 0 }],
    byWindow: [{ window: 'W2', from: '2024-01-01', to: '2024-06-01', returnPct: 3, trades: 5 }, { window: 'W3', from: '2024-06-01', to: '2024-12-01', returnPct: -1, trades: 6 }],
    stability: [{ param: 'atrMult', chosen: 1.8, stability: 0.55 }, { param: 'lookback', chosen: 48, stability: 0.81 }],
  });

  it('bằng chứng WINDOW tô đúng một dòng cửa sổ; tham số kém ổn định tô cảnh báo', () => {
    TestBed.configureTestingModule({ imports: [TradeBotModule], providers: base() });
    const f = TestBed.createComponent(RunMetricsTabComponent);
    f.componentRef.setInput('metrics', metrics);
    f.componentRef.setInput('highlightWindow', 'W3');
    f.detectChanges();
    const el = f.nativeElement as HTMLElement;
    const hi = el.querySelectorAll('.tbl__body .tbl__row.is-highlight');
    expect(hi.length).toBe(1);
    expect(hi[0].textContent).toContain('W3');
    expect(el.querySelectorAll('.tbl__body .tbl__row.is-warning').length).toBe(1);
  });

  it('chưa có số liệu → trạng thái rỗng', () => {
    TestBed.configureTestingModule({ imports: [TradeBotModule], providers: base() });
    const f = TestBed.createComponent(RunMetricsTabComponent);
    f.detectChanges();
    expect((f.nativeElement as HTMLElement).textContent).toContain('Chưa có số liệu');
  });
});

describe('RunInstrumentsTabComponent', () => {
  it('mặc định sắp theo tổng R giảm dần; bấm dòng phát mã coin', () => {
    TestBed.configureTestingModule({ imports: [TradeBotModule], providers: base() });
    const f = TestBed.createComponent(RunInstrumentsTabComponent);
    f.componentRef.setInput('stats', [
      { instrumentId: 'AAA', trades: 10, winRatePct: 50, avgR: 0.1, totalR: 1 },
      { instrumentId: 'BBB', trades: 10, winRatePct: 50, avgR: 0.5, totalR: 5 },
    ]);
    f.componentRef.setInput('highlight', 'AAA');
    f.detectChanges();
    const rows = (f.nativeElement as HTMLElement).querySelectorAll('.tbl__body .tbl__row');
    expect(rows[0].textContent).toContain('BBB');
    expect((f.nativeElement as HTMLElement).querySelectorAll('.is-highlight').length).toBe(1);
    const fired = vi.fn();
    f.componentInstance.openTrades.subscribe(fired);
    (rows[0] as HTMLElement).click();
    expect(fired).toHaveBeenCalledWith('BBB');
  });
});

describe('RunReportPage', () => {
  function make(run = done(), query: Record<string, string> = {}) {
    const params = new BehaviorSubject(convertToParamMap({ runId: 'r1' }));
    const q = new BehaviorSubject(convertToParamMap(query));
    TestBed.configureTestingModule({
      imports: [TradeBotModule],
      providers: [
        ...base(),
        { provide: ActivatedRoute, useValue: { paramMap: params, queryParamMap: q, snapshot: { queryParamMap: q.value } } },
        { provide: RunsApiService, useValue: { getRun: () => of(run), getLossAnalysis: () => of(toLossAnalysis({ dimensions: [], findings: [] })), createReport: () => of({ reportId: 'x' }) } },
        { provide: ThreadsApiService, useValue: { searchThreads: () => of({ items: [1, 2, 3].map((n) => toThread({ id: `t${n}`, runId: 'r1', setupCode: 'S', anchor: { type: 'RUN', ref: {} }, status: 'RESOLVED', messages: [], createdAt: '2026-01-01T00:00:00Z', updatedAt: '2026-01-01T00:00:00Z' })), totalElements: 3 }) } },
        { provide: ReviewsApiService, useValue: { listReviews: () => of([]) } },
      ],
    });
    const f = TestBed.createComponent(RunReportPage);
    f.detectChanges();
    return f;
  }

  it('khung nhìn hẹp: có nút "Thảo luận (3)", không có cột phải', () => {
    const f = make();
    const el = f.nativeElement as HTMLElement;
    expect(el.textContent).toContain('Thảo luận (3)');
    expect(el.querySelector('tb-thread-panel [role="group"]')).toBeNull();
  });

  it('run đang chạy: thanh tiến độ, tab khác Review bị khoá', () => {
    const f = make(done({ status: 'RUNNING', pass: null, summary: null, checks: [], progressPct: 40 }));
    const el = f.nativeElement as HTMLElement;
    expect(el.querySelector('app-realtime-progress-bar')).not.toBeNull();
    const items = (f.componentInstance as any).tabItems() as { value: string; disabled: boolean }[];
    expect(items.find((t) => t.value === 'metrics')?.disabled).toBe(true);
    expect(items.find((t) => t.value === 'review')?.disabled).toBe(false);
    TestBed.inject(RunsApiService);
  });

  it('run còn chạy thì luôn có nút làm mới, vì sự kiện có thể lỡ; đã xong thì không', () => {
    const running = make(done({ status: 'RUNNING', pass: null, summary: null, checks: [] }));
    expect((running.nativeElement as HTMLElement).textContent).toContain('Làm mới');
    TestBed.resetTestingModule();
    expect((make().nativeElement as HTMLElement).textContent).not.toContain('Làm mới');
  });

  it('run FAILED: hiện lỗi của lần chạy', () => {
    const f = make(done({ status: 'FAILED', pass: null, summary: null, checks: [], errorMessage: 'Thiếu dữ liệu nến' }));
    expect((f.nativeElement as HTMLElement).textContent).toContain('Thiếu dữ liệu nến');
  });

  it('?tab=metrics&window=3 → mở tab số liệu, tô cửa sổ W3', () => {
    const f = make(done({ metrics: toRunMetrics({ byWindow: [{ window: 'W3', from: '2024-01-01', to: '2024-06-01', returnPct: 1, trades: 5 }] }) }), { tab: 'metrics', window: '3' });
    expect((f.componentInstance as any).tab()).toBe('metrics');
    expect((f.componentInstance as any).highlightWindow()).toBe('W3');
  });
});
