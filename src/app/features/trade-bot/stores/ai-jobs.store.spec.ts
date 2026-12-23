import { HttpErrorResponse } from '@angular/common/http';
import { NOTIFICATION_SOCKET } from '@core/integrations/notification-socket/notification-socket';
import { fakeNotificationSocket } from '../testing/fake-notification-socket';
import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ToastService } from '@core/notifications/toast.service';
import { TRADE_BOT_REALTIME } from '../../../core/integrations/stomp/realtime-client';
import { AiJobsApiService } from '../api/ai-jobs-api.service';
import { toAiJob } from '../models/ai-job/ai-job.mapper';
import { FakeRealtime } from '../testing/fake-realtime';
import { AiJobsStore, POLL_INTERVAL_MS } from './ai-jobs.store';

const raw = (over: Record<string, unknown> = {}) => ({
  id: 'aij_1', type: 'REVIEW_RUN', target: { runId: 'r1' }, targetKey: 'REVIEW_RUN:r1', status: 'QUEUED',
  limits: { apiCalls: 60, backtests: 0 }, usage: { apiCalls: 0, backtests: 0 }, resultLinks: [], createdAt: 'x', ...over,
});

describe('AiJobsStore', () => {
  let api: { createJob: ReturnType<typeof vi.fn>; getJob: ReturnType<typeof vi.fn>; stopJob: ReturnType<typeof vi.fn> };
  let rt: FakeRealtime;
  let toast: { success: ReturnType<typeof vi.fn>; error: ReturnType<typeof vi.fn> };

  const make = () => TestBed.inject(AiJobsStore);
  /** Như BE: `/topic/ai-jobs` chỉ phát tóm tắt, bản đầy đủ đọc bằng `getJob`. */
  const push = (over: Record<string, unknown>) => {
    const job = toAiJob(raw(over));
    api.getJob.mockReturnValue(of(job));
    rt.emit('/topic/ai-jobs', { id: job.id, type: job.type, status: job.status, targetKey: job.targetKey });
  };

  beforeEach(() => {
    vi.useFakeTimers();
    api = { createJob: vi.fn(), getJob: vi.fn(), stopJob: vi.fn() };
    rt = new FakeRealtime();
    toast = { success: vi.fn(), error: vi.fn() };
    TestBed.configureTestingModule({
      providers: [
        { provide: AiJobsApiService, useValue: api },
        { provide: TRADE_BOT_REALTIME, useValue: rt },
        { provide: ToastService, useValue: toast },
        { provide: NOTIFICATION_SOCKET, useValue: null },
      ],
    });
  });
  afterEach(() => vi.useRealTimers());

  it('mỗi key chỉ một job: bấm lần hai khi đang chạy không gọi API', () => {
    api.createJob.mockReturnValue(of(toAiJob(raw())));
    const store = make();
    store.startJob('REVIEW_RUN', { runId: 'r1' });
    store.startJob('REVIEW_RUN', { runId: 'r1' });
    expect(api.createJob).toHaveBeenCalledTimes(1);
    expect(store.jobFor('REVIEW_RUN:r1')()?.id).toBe('aij_1');
  });

  it('409 AI_JOB_ALREADY_RUNNING → lấy job có sẵn, không toast lỗi, không tạo job thứ hai', () => {
    api.createJob.mockReturnValue(
      throwError(() => new HttpErrorResponse({ status: 409, error: { errorCode: 'AI_JOB_ALREADY_RUNNING', data: { jobId: 'aij_9' } } })),
    );
    api.getJob.mockReturnValue(of(toAiJob(raw({ id: 'aij_9', status: 'RUNNING' }))));
    const store = make();
    store.startJob('REVIEW_RUN', { runId: 'r1' });
    expect(api.getJob).toHaveBeenCalledWith('aij_9');
    expect(store.jobFor('REVIEW_RUN:r1')()?.id).toBe('aij_9');
    expect(toast.error).not.toHaveBeenCalled();
    expect(api.createJob).toHaveBeenCalledTimes(1);
  });

  it('lỗi khác → toast lỗi với errorMessage backend', () => {
    api.createJob.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 500, error: { errorCode: 'X', errorMessage: 'hỏng' } })));
    make().startJob('REVIEW_RUN', { runId: 'r1' });
    expect(toast.error).toHaveBeenCalledWith('hỏng');
  });

  it('STOMP báo SUCCEEDED → finished$ phát, toast kèm link', () => {
    api.createJob.mockReturnValue(of(toAiJob(raw({ status: 'RUNNING' }))));
    const store = make();
    const done: string[] = [];
    store.finished$.subscribe((j) => done.push(j.id));
    store.startJob('REVIEW_RUN', { runId: 'r1' });
    push({ status: 'SUCCEEDED', resultLinks: [{ kind: 'REVIEW', ref: 'rev_2' }] });
    expect(done).toEqual(['aij_1']);
    const link = toast.success.mock.calls[0][2];
    expect(link.url).toBe('/trade-bot/runs/r1?tab=review'.split('?')[0]);
  });

  it('chuông đang kết nối thì không toast lần nữa, nhưng finished$ vẫn phát', () => {
    const socket = fakeNotificationSocket();
    TestBed.overrideProvider(NOTIFICATION_SOCKET, { useValue: socket });
    api.createJob.mockReturnValue(of(toAiJob(raw({ status: 'RUNNING' }))));
    const store = make();
    const done: string[] = [];
    store.finished$.subscribe((j) => done.push(j.id));
    store.startJob('REVIEW_RUN', { runId: 'r1' });
    push({ status: 'SUCCEEDED' });
    store.startJob('REPLY_THREADS', {});
    expect(done).toEqual(['aij_1']);
    expect(toast.success).not.toHaveBeenCalled();
  });

  it('FAILED → toast lỗi với errorMessage và link tới nhật ký', () => {
    api.createJob.mockReturnValue(of(toAiJob(raw({ status: 'RUNNING' }))));
    const store = make();
    store.startJob('REVIEW_RUN', { runId: 'r1' });
    push({ status: 'FAILED', errorMessage: 'quá giới hạn' });
    expect(toast.error.mock.calls[0][0]).toBe('quá giới hạn');
    expect(toast.error.mock.calls[0][2].url).toBe('/trade-bot/ai-jobs/aij_1');
  });

  it('fallback=true → getJob mỗi 5s, dừng khi job xong', () => {
    api.createJob.mockReturnValue(of(toAiJob(raw({ status: 'RUNNING' }))));
    api.getJob.mockReturnValueOnce(of(toAiJob(raw({ status: 'RUNNING' })))).mockReturnValue(of(toAiJob(raw({ status: 'SUCCEEDED' }))));
    const store = make();
    store.startJob('REVIEW_RUN', { runId: 'r1' });
    vi.advanceTimersByTime(POLL_INTERVAL_MS);
    expect(api.getJob).not.toHaveBeenCalled();
    rt.fallback.set(true);
    vi.advanceTimersByTime(POLL_INTERVAL_MS);
    expect(api.getJob).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(POLL_INTERVAL_MS);
    expect(api.getJob).toHaveBeenCalledTimes(2);
    vi.advanceTimersByTime(POLL_INTERVAL_MS * 3);
    expect(api.getJob).toHaveBeenCalledTimes(2);
  });

  it('runningCount đếm job đang chạy, giảm khi job xong', () => {
    api.createJob.mockReturnValueOnce(of(toAiJob(raw({ id: 'a', targetKey: 'REVIEW_RUN:r1', status: 'RUNNING' }))));
    api.createJob.mockReturnValueOnce(of(toAiJob(raw({ id: 'b', target: { runId: 'r2' }, targetKey: 'REVIEW_RUN:r2', status: 'RUNNING' }))));
    const store = make();
    store.startJob('REVIEW_RUN', { runId: 'r1' });
    store.startJob('REVIEW_RUN', { runId: 'r2' });
    expect(store.runningCount()).toBe(2);
    push({ id: 'a', status: 'SUCCEEDED' });
    expect(store.runningCount()).toBe(1);
  });

  it('stopJob: chỉ đổi STOPPED khi server trả', () => {
    api.createJob.mockReturnValue(of(toAiJob(raw({ status: 'RUNNING' }))));
    let reply: (v: unknown) => void = () => undefined;
    api.stopJob.mockReturnValue({ subscribe: (o: { next: (v: unknown) => void }) => (reply = o.next) });
    const store = make();
    store.startJob('REVIEW_RUN', { runId: 'r1' });
    store.stopJob('aij_1');
    expect(store.jobFor('REVIEW_RUN:r1')()?.status).toBe('RUNNING');
    reply(toAiJob(raw({ status: 'STOPPED' })));
    expect(store.jobFor('REVIEW_RUN:r1')()?.status).toBe('STOPPED');
  });


  it('/topic/ai-jobs chỉ phát tóm tắt: tải lại job, không ghi đè target và hạn mức', () => {
    api.createJob.mockReturnValue(of(toAiJob(raw({ status: 'RUNNING' }))));
    api.getJob.mockReturnValue(of(toAiJob(raw({ status: 'SUCCEEDED', usage: { apiCalls: 7, backtests: 0 } }))));
    const store = make();
    store.startJob('REVIEW_RUN', { runId: 'r1' });
    const finished = vi.fn();
    store.finished$.subscribe(finished);

    rt.emit('/topic/ai-jobs', { id: 'aij_1', type: 'REVIEW_RUN', status: 'SUCCEEDED', targetKey: 'REVIEW_RUN:r1' });

    expect(api.getJob).toHaveBeenCalledWith('aij_1');
    expect(finished).toHaveBeenCalledWith(expect.objectContaining({ target: { runId: 'r1' }, limits: { apiCalls: 60, backtests: 0 }, usage: { apiCalls: 7, backtests: 0 } }));
  });
});
