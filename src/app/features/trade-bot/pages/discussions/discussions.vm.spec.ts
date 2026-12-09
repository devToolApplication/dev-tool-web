import { describe, expect, it } from 'vitest';
import { toThread } from '../../models/thread/thread.mapper';
import { DEFAULT_STATUSES, canResolve, canSendToAi, criteriaFromQuery, firstComment, toThreadGroups } from './discussions.vm';

const th = (id: string, setupCode: string, status: string, body = 'hỏi') =>
  toThread({ id, runId: 'r1', setupCode, anchor: { type: 'RUN', ref: {} }, status, messages: [{ id: `m${id}`, author: { type: 'USER', name: 'u' }, body, createdAt: '2026-01-01T00:00:00Z' }], createdAt: '2026-01-01T00:00:00Z', updatedAt: '2026-01-01T00:00:00Z' });

describe('toThreadGroups', () => {
  const list = [
    th('1', 'SELL_RES_REJECT', 'AI_REPLIED'),
    th('2', 'BUY_SUP_BOUNCE', 'AWAITING_AI'),
    th('3', 'SELL_RES_REJECT', 'AWAITING_AI'),
    th('4', 'SELL_EMA_PULLBACK', 'RESOLVED'),
    th('5', 'SELL_RES_REJECT', 'AWAITING_AI'),
    th('6', 'BUY_SUP_BOUNCE', 'AI_REPLIED'),
    th('7', 'BUY_BREAKOUT_RETEST', 'AWAITING_AI'),
  ];

  it('7 luồng của 4 setup → 4 nhóm theo thứ tự xuất hiện', () => {
    const g = toThreadGroups(list);
    expect(g.map((x) => x.setupCode)).toEqual(['SELL_RES_REJECT', 'BUY_SUP_BOUNCE', 'SELL_EMA_PULLBACK', 'BUY_BREAKOUT_RETEST']);
    expect(g.reduce((n, x) => n + x.total, 0)).toBe(7);
  });

  it('SELL_RES_REJECT: 3 luồng · 2 chờ AI · 1 AI đã trả lời', () => {
    const g = toThreadGroups(list)[0];
    expect(g.summaryKey).toBe('tradeBot.discussions.groupSummary');
    expect(g.summaryParams).toEqual({ total: 3, awaiting: 2, replied: 1 });
    expect(g.threads.map((t) => t.id)).toEqual(['1', '3', '5']);
  });

  it('danh sách rỗng → không có nhóm', () => {
    expect(toThreadGroups([])).toEqual([]);
  });
});

describe('criteriaFromQuery', () => {
  const q = (o: Record<string, string>) => ({ get: (k: string) => o[k] ?? null });
  it('mặc định lọc AWAITING_AI,AI_REPLIED, trang 0, size 20', () => {
    expect(criteriaFromQuery(q({}))).toEqual({ status: DEFAULT_STATUSES, setupCode: null, runId: null, days: null, page: 0, size: 20 });
  });
  it('bỏ trạng thái sai; days chỉ nhận 7/30/90; page không hợp lệ về 0', () => {
    const c = criteriaFromQuery(q({ status: 'RESOLVED,BAD', days: '30', page: '-1', setupCode: 'S' }));
    expect(c).toMatchObject({ status: 'RESOLVED', days: 30, page: 0, setupCode: 'S' });
    expect(criteriaFromQuery(q({ status: 'BAD', days: '5' }))).toMatchObject({ status: DEFAULT_STATUSES, days: null });
  });
});

describe('quyền thao tác & comment đầu', () => {
  it('chỉ AWAITING_AI gửi được, chỉ AI_REPLIED chốt được', () => {
    expect([canSendToAi('AWAITING_AI'), canSendToAi('AI_REPLIED'), canSendToAi('RESOLVED')]).toEqual([true, false, false]);
    expect([canResolve('AWAITING_AI'), canResolve('AI_REPLIED'), canResolve('RESOLVED')]).toEqual([false, true, false]);
  });
  it('firstComment lấy tin của người dùng', () => {
    expect(firstComment(th('1', 'S', 'AWAITING_AI', 'câu hỏi'))).toBe('câu hỏi');
  });
});
