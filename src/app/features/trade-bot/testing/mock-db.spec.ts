import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { JOB_DONE_AFTER_MS, JOB_RUNNING_AFTER_MS, MockDb, targetKeyOf } from './mock-db';
import { matchPattern } from './mock-handler';
import type { MockHandler } from './mock-handler';

function call(handlers: MockHandler[], method: string, path: string, body?: unknown, query: Record<string, string> = {}): any {
  for (const h of handlers) {
    if (h.method !== method) continue;
    const params = matchPattern(h.pattern, path);
    if (params) return h.handle({ method, path, admin: false, params, query: new Map(Object.entries(query)), body });
  }
  throw new Error('no handler ' + method + ' ' + path);
}

describe('MockDb', () => {
  let db: MockDb;
  let h: MockHandler[];
  beforeEach(() => {
    vi.useFakeTimers();
    db = TestBed.inject(MockDb);
    h = db.handlers();
  });
  afterEach(() => vi.useRealTimers());

  it('AI job tự chuyển QUEUED → RUNNING (1s) → SUCCEEDED (4s)', () => {
    const created = call(h, 'POST', '/ai-jobs', { type: 'REVIEW_RUN', target: { runId: 'run_new' } });
    const id = created.data.id;
    expect(created.data.status).toBe('QUEUED');
    vi.advanceTimersByTime(JOB_RUNNING_AFTER_MS);
    expect(call(h, 'GET', `/ai-jobs/${id}`).data.status).toBe('RUNNING');
    vi.advanceTimersByTime(JOB_DONE_AFTER_MS - JOB_RUNNING_AFTER_MS);
    const done = call(h, 'GET', `/ai-jobs/${id}`).data;
    expect(done.status).toBe('SUCCEEDED');
    expect(done.resultLinks.length).toBe(1);
  });

  it('tạo trùng khi job cũ còn chạy → 409 có data.jobId', () => {
    const first = call(h, 'POST', '/ai-jobs', { type: 'REVIEW_RUN', target: { runId: 'run_dup' } });
    const second = call(h, 'POST', '/ai-jobs', { type: 'REVIEW_RUN', target: { runId: 'run_dup' } });
    expect(second.status).toBe(409);
    expect(second.errorCode).toBe('AI_JOB_ALREADY_RUNNING');
    expect(second.data.jobId).toBe(first.data.id);
  });

  it('phát sự kiện job qua jobEvents$', () => {
    const seen: string[] = [];
    db.jobEvents$.subscribe((j) => seen.push(j['status']));
    call(h, 'POST', '/ai-jobs', { type: 'REVIEW_RUN', target: { runId: 'run_ev' } });
    vi.advanceTimersByTime(JOB_DONE_AFTER_MS);
    expect(seen).toEqual(['RUNNING', 'SUCCEEDED']);
  });

  it('stop chuyển STOPPED', () => {
    const id = call(h, 'POST', '/ai-jobs', { type: 'REVIEW_RUN', target: { runId: 'run_st' } }).data.id;
    expect(call(h, 'POST', `/ai-jobs/${id}/stop`).data.status).toBe('STOPPED');
    vi.advanceTimersByTime(JOB_DONE_AFTER_MS);
    expect(call(h, 'GET', `/ai-jobs/${id}`).data.status).toBe('STOPPED');
  });

  it('summary: 12 setup, 4 duyệt, lọc theo trạng thái và phân trang', () => {
    const all = call(h, 'GET', '/setups/summary', undefined, { size: '5', page: '0' }).data;
    expect(all.metadata.totalElements).toBe(12);
    expect(all.data.length).toBe(5);
    expect(call(h, 'GET', '/setups/summary/counts').data.approved).toBe(4);
    expect(call(h, 'GET', '/setups/summary', undefined, { status: 'DISABLED' }).data.data.length).toBe(1);
  });

  it('run_8f2: 6 check, 312 lệnh, trades size 500', () => {
    const run = call(h, 'GET', '/runs/run_8f2').data;
    expect(run.checks.length).toBe(6);
    expect(call(h, 'GET', '/runs/run_8f2/trades', undefined, { size: '500' }).data.metadata.totalElements).toBe(312);
  });

  it('review run_8f2 có 2 bản, bản 2 có băng cập nhật', () => {
    const list = call(h, 'GET', '/runs/run_8f2/reviews').data;
    expect(list.length).toBe(2);
    expect(list[1].triggeredByThreadIds.length).toBe(1);
  });

  it('chốt luồng tạo ghi chú; approve run không ĐẠT bị 422', () => {
    call(h, 'POST', '/threads/thr_2/resolve', { conclusion: 'ok' });
    expect(call(h, 'GET', '/setups/SELL_RES_REJECT/notes').data.data[0].conclusion).toBe('ok');
    const rej = call(h, 'POST', '/setups/SELL_RES_REJECT/versions/6/approve', { runId: 'run_8f2', reason: 'x' });
    expect(rej.status).toBe(422);
    expect(rej.data.violations.length).toBeGreaterThan(0);
  });

  it('không tồn tại → 404 mã riêng', () => {
    expect(call(h, 'GET', '/setups/NOPE/versions').errorCode).toBe('SETUP_NOT_FOUND');
    expect(call(h, 'GET', '/runs/nope').status).toBe(404);
  });

  it('targetKeyOf đúng quy ước backend', () => {
    expect(targetKeyOf('REVIEW_RUN', { runId: 'r' })).toBe('REVIEW_RUN:r');
    expect(targetKeyOf('REPLY_THREADS', { threadIds: ['b', 'a'] })).toBe('REPLY_THREADS:a,b');
    expect(targetKeyOf('REPLY_THREADS', { scope: 'ALL_AWAITING' })).toBe('REPLY_THREADS:ALL_AWAITING');
    expect(targetKeyOf('COMPARE_RUNS', { runA: 'a', runB: 'b' })).toBe('COMPARE_RUNS:a:b');
  });
});
