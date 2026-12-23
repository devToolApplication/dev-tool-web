import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { Subject, defer, of, throwError } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ToastService } from '@core/notifications/toast.service';
import { ReviewsApiService } from '../api/reviews-api.service';
import { RunsApiService } from '../api/runs-api.service';
import { toReview } from '../models/review/review.mapper';
import { toLossAnalysis, toRun } from '../models/run/run.mapper';
import { AiJobsStore } from './ai-jobs.store';
import { NOTIFICATION_SOCKET } from '@core/integrations/notification-socket/notification-socket';
import { fakeNotificationSocket } from '../testing/fake-notification-socket';
import { runErrorText, RunReportStore } from './run-report.store';

const run = (status: string, extra: Record<string, unknown> = {}) => toRun({ runId: 'r1', status, mode: 'WALK_FORWARD', ...extra });

describe('RunReportStore', () => {
  let reviewsApi: { listReviews: ReturnType<typeof vi.fn> };
  let api: { getRun: ReturnType<typeof vi.fn>; getLossAnalysis: ReturnType<typeof vi.fn>; searchRuns: ReturnType<typeof vi.fn>; createReport: ReturnType<typeof vi.fn>; getReportHtml: ReturnType<typeof vi.fn> };
  let socket: ReturnType<typeof fakeNotificationSocket>;
  let finished$: Subject<{ status: string; type: string; target: Record<string, unknown> }>;
  let toast: { error: ReturnType<typeof vi.fn> };

  beforeEach(() => {
    vi.useFakeTimers();
    socket = fakeNotificationSocket();
    finished$ = new Subject();
    toast = { error: vi.fn() };
    api = { searchRuns: vi.fn().mockReturnValue(of({ items: [run('DONE', { runId: 'r2' })] })), createReport: vi.fn().mockReturnValue(of({ reportId: 'rep1' })), getReportHtml: vi.fn().mockReturnValue(of('<html></html>')), getRun: vi.fn().mockReturnValue(of(run('RUNNING'))), getLossAnalysis: vi.fn().mockReturnValue(of(toLossAnalysis({ dimensions: [], findings: [] }))) };
    const mk = (id: string) => ({ id, text: id, evidence: [], change: 'UNCHANGED', previousText: null });
    reviewsApi = { listReviews: vi.fn().mockReturnValue(of([toReview({ id: 'a', version: 2, summary: '', sections: { strengths: [mk('i1'), mk('i2')], weaknesses: [mk('i3')] } }), toReview({ id: 'b', version: 1, summary: '', sections: { strengths: [mk('i1')] } })])) };
    TestBed.configureTestingModule({
      providers: [
        RunReportStore,
        { provide: RunsApiService, useValue: api },
        { provide: ReviewsApiService, useValue: reviewsApi },
        { provide: NOTIFICATION_SOCKET, useValue: socket },
        { provide: AiJobsStore, useValue: { finished$ } },
        { provide: ToastService, useValue: toast },
      ],
    });
  });
  afterEach(() => {
    vi.useRealTimers();
    TestBed.inject(RunReportStore).ngOnDestroy();
  });

  it('không tự gọi lại theo đồng hồ, kể cả khi mất kết nối', () => {
    TestBed.inject(RunReportStore).load('r1');
    socket.status.set('disconnected');
    vi.advanceTimersByTime(60_000);
    expect(api.getRun).toHaveBeenCalledTimes(1);
  });

  it('một lô sự kiện của run đang xem → tải lại một lần; lô nối lại cũng tải lại; xong rồi thì thôi', () => {
    const s = TestBed.inject(RunReportStore);
    s.load('r1');
    socket.emit('backtest.run', 'r1');
    socket.emit('backtest.run', 'r1');
    socket.emit('backtest.run', 'other');
    vi.advanceTimersByTime(500);
    expect(api.getRun).toHaveBeenCalledTimes(2);
    api.getRun.mockReturnValue(of(run('FAILED', { errorMessage: 'Thiếu dữ liệu' })));
    socket.reconnected$.next();
    vi.advanceTimersByTime(500);
    expect(s.failure()).toBe('Thiếu dữ liệu');
    socket.emit('backtest.run', 'r1');
    vi.advanceTimersByTime(500);
    expect(api.getRun).toHaveBeenCalledTimes(3);
  });

  it('tải lại hỏng thì thử lại', () => {
    const s = TestBed.inject(RunReportStore);
    s.load('r1');
    let failing = true;
    api.getRun.mockReturnValue(defer(() => (failing ? throwError(() => new Error('down')) : of(run('DONE')))));
    socket.emit('backtest.run', 'r1');
    vi.advanceTimersByTime(500);
    failing = false;
    vi.advanceTimersByTime(5000);
    expect(s.isActive()).toBe(false);
  });

  it('sự kiện đến khi run còn đang tải → đọc lại sau khi tải xong', () => {
    const first = new Subject<ReturnType<typeof run>>();
    api.getRun.mockReturnValueOnce(first);
    const s = TestBed.inject(RunReportStore);
    s.load('r1');
    socket.emit('backtest.run', 'r1');
    vi.advanceTimersByTime(500);
    api.getRun.mockReturnValue(of(run('DONE')));
    first.next(run('RUNNING'));
    expect(api.getRun).toHaveBeenCalledTimes(2);
    expect(s.isActive()).toBe(false);
  });

  it('mở run khác thì bỏ theo dõi run cũ, phản hồi cũ đến sau không ghi đè', () => {
    const s = TestBed.inject(RunReportStore);
    s.load('r1');
    const late = new Subject<ReturnType<typeof run>>();
    api.getRun.mockReturnValueOnce(late);
    socket.emit('backtest.run', 'r1');
    vi.advanceTimersByTime(500);
    api.getRun.mockReturnValue(of(run('RUNNING', { runId: 'r2' })));
    s.load('r2');
    late.next(run('DONE'));
    expect(s.run()?.runId).toBe('r2');
    const calls = api.getRun.mock.calls.length;
    socket.emit('backtest.run', 'r1');
    vi.advanceTimersByTime(500);
    expect(api.getRun.mock.calls.length).toBe(calls);
  });

  it('huỷ store thì bỏ theo dõi', () => {
    const s = TestBed.inject(RunReportStore);
    s.load('r1');
    s.ngOnDestroy();
    socket.emit('backtest.run', 'r1');
    vi.advanceTimersByTime(500);
    expect(api.getRun).toHaveBeenCalledTimes(1);
  });

  it('mở tab loss hai lần → getLossAnalysis gọi một lần', () => {
    api.getRun.mockReturnValue(of(run('DONE')));
    const s = TestBed.inject(RunReportStore);
    s.load('r1');
    s.setTab('loss');
    s.setTab('metrics');
    s.setTab('loss');
    expect(api.getLossAnalysis).toHaveBeenCalledTimes(1);
  });

  it('tab loss được chọn trước khi run tải xong vẫn tải khi run về', () => {
    api.getRun.mockReturnValue(of(run('DONE')));
    const s = TestBed.inject(RunReportStore);
    s.setTab('loss');
    expect(api.getLossAnalysis).not.toHaveBeenCalled();
    s.load('r1');
    expect(api.getLossAnalysis).toHaveBeenCalledTimes(1);
  });

  it('loss-analysis lỗi → không tự gọi lại vô hạn; reloadLoss gọi lại một lần', () => {
    api.getRun.mockReturnValue(of(run('DONE')));
    api.getLossAnalysis.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 500, error: { errorCode: 'X', errorMessage: 'Hỏng' } })));
    const s = TestBed.inject(RunReportStore);
    s.load('r1');
    s.setTab('loss');
    s.setTab('loss');
    expect(api.getLossAnalysis).toHaveBeenCalledTimes(1);
    expect(s.lossError()).toBe('Hỏng');
    s.reloadLoss();
    expect(api.getLossAnalysis).toHaveBeenCalledTimes(2);
  });

  it('lỗi 404 khi tải run → error là thông điệp backend', () => {
    api.getRun.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 404, error: { errorCode: 'RUN_NOT_FOUND', errorMessage: 'Không tìm thấy lần chạy' } })));
    const s = TestBed.inject(RunReportStore);
    s.load('nope');
    expect(s.error()).toBe('Không tìm thấy lần chạy');
    expect(s.run()).toBeNull();
  });

  it('đã có review sau khi tải', () => {
    api.getRun.mockReturnValue(of(run('DONE')));
    const s = TestBed.inject(RunReportStore);
    s.load('r1');
    expect(s.hasReview()).toBe(true);
  });

  describe('review', () => {
    beforeEach(() => api.getRun.mockReturnValue(of(run('DONE'))));

    it('mặc định xem bản mới nhất; danh sách sắp theo bản', () => {
      const s = TestBed.inject(RunReportStore);
      s.load('r1');
      expect(s.reviews().map((r) => r.version)).toEqual([1, 2]);
      expect(s.currentReview()?.version).toBe(2);
      expect(s.reviewItems().map((i) => i.id)).toEqual(['i1', 'i2', 'i3']);
    });

    it('selectNextItem: chưa chọn → ý đầu; ở ý cuối thì giữ nguyên ý cuối', () => {
      const s = TestBed.inject(RunReportStore);
      s.load('r1');
      s.selectNextItem();
      expect(s.selectedItemId()).toBe('i1');
      s.selectNextItem(); s.selectNextItem(); s.selectNextItem();
      expect(s.selectedItemId()).toBe('i3');
    });

    it('selectPrevItem: ở ý đầu giữ nguyên; chưa chọn → ý cuối', () => {
      const s = TestBed.inject(RunReportStore);
      s.load('r1');
      s.selectPrevItem();
      expect(s.selectedItemId()).toBe('i3');
      s.selectReviewItem('i1');
      s.selectPrevItem();
      expect(s.selectedItemId()).toBe('i1');
    });

    it('đổi sang bản không có ý đang chọn → bỏ chọn', () => {
      const s = TestBed.inject(RunReportStore);
      s.load('r1');
      s.selectReviewItem('i3');
      s.selectReviewVersion(1);
      expect(s.selectedItemId()).toBeNull();
      expect(s.currentReview()?.version).toBe(1);
    });

    it('chưa có review: không lỗi khi chọn ý', () => {
      reviewsApi.listReviews.mockReturnValue(of([]));
      const s = TestBed.inject(RunReportStore);
      s.load('r1');
      s.selectNextItem();
      expect(s.selectedItemId()).toBeNull();
      expect(s.hasReview()).toBe(false);
    });

    it('loadReviews(true) chọn lại bản mới nhất', () => {
      const s = TestBed.inject(RunReportStore);
      s.load('r1');
      s.selectReviewVersion(1);
      s.loadReviews(true);
      expect(s.currentReview()?.version).toBe(2);
    });
  });

  it('loadSiblingRuns: gọi searchRuns theo setup của run đang xem; lỗi → danh sách rỗng', () => {
    const s = TestBed.inject(RunReportStore);
    api.getRun.mockReturnValue(of(run('DONE', { setupCode: 'S1' })));
    s.load('r1');
    s.loadSiblingRuns();
    expect(api.searchRuns).toHaveBeenCalledWith({ setupCode: 'S1', size: 50 });
    expect(s.siblingRuns().map((r) => r.runId)).toEqual(['r2']);
    api.searchRuns.mockReturnValue(throwError(() => new Error('x')));
    s.loadSiblingRuns();
    expect(s.siblingRuns()).toEqual([]);
  });

  it('loadSiblingRuns: chưa có run thì không gọi API', () => {
    TestBed.inject(RunReportStore).loadSiblingRuns();
    expect(api.searchRuns).not.toHaveBeenCalled();
  });

  it('exportReport: tạo báo cáo, tải HTML rồi gọi onReady với nội dung, tắt cờ bận', () => {
    const s = TestBed.inject(RunReportStore);
    s.load('r1');
    const ready = vi.fn();
    s.exportReport(ready);
    expect(api.createReport).toHaveBeenCalledWith('r1');
    expect(api.getReportHtml).toHaveBeenCalledWith('rep1');
    expect(ready).toHaveBeenCalledWith('<html></html>');
    expect(s.isReportBusy()).toBe(false);
  });

  it('exportReport: lỗi hiện toast, không gọi onReady, tắt cờ bận', () => {
    const s = TestBed.inject(RunReportStore);
    s.load('r1');
    api.createReport.mockReturnValue(throwError(() => new Error('x')));
    const ready = vi.fn();
    s.exportReport(ready);
    expect(ready).not.toHaveBeenCalled();
    expect(toast.error).toHaveBeenCalledWith('tradeBot.runReport.reportFailed');
    expect(s.isReportBusy()).toBe(false);
  });

  it('AI job REVIEW_RUN của run này xong → tải lại review; job của run khác thì bỏ qua', () => {
    const s = TestBed.inject(RunReportStore);
    s.load('r1');
    reviewsApi.listReviews.mockClear();
    finished$.next({ status: 'SUCCEEDED', type: 'REVIEW_RUN', target: { runId: 'khac' } });
    expect(reviewsApi.listReviews).not.toHaveBeenCalled();
    finished$.next({ status: 'FAILED', type: 'REVIEW_RUN', target: { runId: 'r1' } });
    expect(reviewsApi.listReviews).not.toHaveBeenCalled();
    finished$.next({ status: 'SUCCEEDED', type: 'REVIEW_RUN', target: { runId: 'r1' } });
    expect(reviewsApi.listReviews).toHaveBeenCalledTimes(1);
    finished$.next({ status: 'SUCCEEDED', type: 'REPLY_THREADS', target: {} });
    expect(reviewsApi.listReviews).toHaveBeenCalledTimes(2);
  });
});

describe('runErrorText', () => {
  it('mã lỗi đã biết thành khoá i18n; thông báo khác giữ nguyên', () => {
    expect(runErrorText('NO_ELIGIBLE_WINDOW')).toBe('tradeBot.runReport.errorCode.NO_ELIGIBLE_WINDOW');
    expect(runErrorText('RUN_TIMEOUT')).toBe('tradeBot.runReport.errorCode.RUN_TIMEOUT');
    expect(runErrorText('Thiếu dữ liệu')).toBe('Thiếu dữ liệu');
    expect(runErrorText(null)).toBe('tradeBot.common.loadFailed');
  });
});
