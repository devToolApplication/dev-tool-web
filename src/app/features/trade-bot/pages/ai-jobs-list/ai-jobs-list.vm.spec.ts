import { describe, expect, it } from 'vitest';
import { buildJobsTableConfig, criteriaFromQuery, jobDurationMs, resultHref, toTargetVm } from './ai-jobs-list.vm';

describe('toTargetVm', () => {
  it('REVIEW_RUN link tới báo cáo run', () => {
    expect(toTargetVm({ type: 'REVIEW_RUN', target: { runId: 'run_8f2' } })).toMatchObject({ text: 'run_8f2', link: '/trade-bot/runs/run_8f2' });
  });
  it('REPLY_THREADS: tất cả chờ AI / số luồng cụ thể', () => {
    expect(toTargetVm({ type: 'REPLY_THREADS', target: { scope: 'ALL_AWAITING' } }).key).toBe('tradeBot.aiJobs.target.allAwaiting');
    expect(toTargetVm({ type: 'REPLY_THREADS', target: { threadIds: ['a', 'b'] } }).params).toEqual({ count: 2 });
  });
  it('COMPARE_RUNS có a/b trong query; DRAFT_RULE cắt dài và không có link', () => {
    expect(toTargetVm({ type: 'COMPARE_RUNS', target: { runA: 'x', runB: 'y' } })).toMatchObject({ text: 'x ↔ y', queryParams: { a: 'x', b: 'y' } });
    const d = toTargetVm({ type: 'DRAFT_RULE', target: { description: 'a'.repeat(100) } });
    expect(d.text.length).toBe(60);
    expect(d.link).toBeNull();
  });
});

describe('jobDurationMs', () => {
  it('đã xong: hiệu hai mốc; còn chạy: tới now; chưa bắt đầu: null', () => {
    expect(jobDurationMs({ startedAt: '2026-01-01T00:00:00Z', finishedAt: '2026-01-01T00:00:10Z' }, 0)).toBe(10_000);
    expect(jobDurationMs({ startedAt: '2026-01-01T00:00:00Z', finishedAt: null }, Date.parse('2026-01-01T00:00:05Z'))).toBe(5000);
    expect(jobDurationMs({ startedAt: null, finishedAt: null }, 1)).toBeNull();
  });
});

describe('resultHref & criteria & table', () => {
  it('REVIEW → tab review, THREAD → thảo luận, kiểu lạ → null', () => {
    expect(resultHref({ target: { runId: 'r1' } }, { kind: 'REVIEW', ref: 'rev' })).toEqual({ path: '/trade-bot/runs/r1', queryParams: { tab: 'review' } });
    expect(resultHref({ target: {} }, { kind: 'THREAD', ref: 't' })?.path).toBe('/trade-bot/discussions');
    expect(resultHref({ target: {} }, { kind: 'OTHER', ref: 'x' })).toBeNull();
  });
  it('criteriaFromQuery bỏ giá trị sai', () => {
    const q = (o: Record<string, string>) => ({ get: (k: string) => o[k] ?? null });
    expect(criteriaFromQuery(q({ type: 'REVIEW_RUN', status: 'BAD', days: '7', page: '2' }))).toEqual({ type: 'REVIEW_RUN', status: null, days: 7, page: 2, size: 10 });
    expect(criteriaFromQuery(q({ type: 'NOPE', days: '5' }))).toMatchObject({ type: null, days: null, page: 0 });
  });
  it('job lỗi → dòng danger', () => {
    const c = buildJobsTableConfig();
    expect(c.rowClass?.({ status: 'FAILED' } as never)).toBe('is-danger');
    expect(c.rowClass?.({ status: 'SUCCEEDED' } as never)).toBeNull();
  });
});
