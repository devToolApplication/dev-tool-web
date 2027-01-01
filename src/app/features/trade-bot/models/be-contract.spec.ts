/**
 * Hợp đồng với trade-bot-mcrs: mọi JSON ở đây có đúng hình dạng backend đang trả
 * (record trong `modules/<nghiệp vụ>/api/response`). Đổi mapper thì giữ các ca này xanh.
 */
import { describe, expect, it } from 'vitest';
import { toAiJob } from './ai-job/ai-job.mapper';
import { toExperiment, toExperimentDetail } from './experiment/experiment.mapper';
import { toOpsOverview } from './ops/ops.mapper';
import { toLossAnalysis, toRun, toTradeDetail } from './run/run.mapper';
import { toSignal, toSignalParams } from './signal/signal.mapper';
import { toNote, toNotes, toThread, toWireAnchor } from './thread/thread.mapper';

const METRICS = { trades: 375, winRatePct: 56.8, expectancyR: 0.31, totalR: 115.9, cagrPct: 32.2, maxDrawdownPct: 14.8, calmar: 2.17 };

describe('hợp đồng BE: vận hành', () => {
  const overview = toOpsOverview(
    {
      websocket: { connections: 1, streams: 10, reconnects24h: 0, lagMs: 161, staleInstruments: ['BINANCE_UM:ADAUSDT'] },
      sync: { lastRunAt: '2026-12-18T20:48:04Z', failing: [{ instrumentId: 'BINANCE_UM:DOGEUSDT', errorCode: 'RATE_LIMITED', at: '2026-12-18T20:48:04Z' }], weightUsed: 0, weightLimit: 1200, http429Last24h: 0, http418Last24h: 0 },
      backfill: [{ instrumentId: 'BINANCE_UM:XRPUSDT', monthsDone: 3, monthsTotal: 6 }],
      queue: { active: [{ runId: 'run_1', setupCode: 'A', version: 1, status: 'RUNNING', progress: { phase: 'SIM', pct: 10 }, startedAt: null, createdBy: 'lamld', byAi: true }], failedRecent: [] },
    },
    0,
  );

  it('coin đồng bộ lỗi (đối tượng) và coin chậm (mảng id) không bị bỏ mất', () => {
    expect(overview.sync?.failing).toEqual([{ symbol: 'DOGEUSDT', error: 'RATE_LIMITED' }]);
    expect(overview.websocket?.staleSymbols).toEqual(['ADAUSDT']);
    expect(overview.websocket?.state).toBe('SLOW');
    expect(overview.issues.map((i) => i.message)).toContain('DOGEUSDT: đồng bộ lỗi');
    expect(overview.backfill?.[0].symbol).toBe('XRPUSDT');
  });
});

describe('hợp đồng BE: AI job', () => {
  it('createdBy là chuỗi', () => {
    expect(toAiJob({ id: 'aij_1', createdBy: 'trade-bot-ai' }).createdBy).toBe('trade-bot-ai');
  });
});

describe('hợp đồng BE: tín hiệu', () => {
  const raw = {
    id: 'sig_1', setup: { code: 'V20', version: 2 }, instrumentId: 'BINANCE_UM:BTCUSDT', barTime: '2026-12-20T10:00:00Z', side: 'BUY', status: 'ENTERED',
    plan: { entry: 'NEXT_OPEN', refPrice: 100, sl: 95, tp: 110, rr: 2, maxBars: 96, atr: 2 },
    outcome: { state: 'WIN', entryPrice: 101, entryTime: '2026-12-20T11:00:00Z', exitPrice: 110, exitTime: '2026-12-21T00:00:00Z', r: 1.5, mfeR: 2, maeR: -0.2 },
  };

  it('đọc barTime, setup lồng, giá kế hoạch và kết quả', () => {
    expect(toSignal(raw)).toMatchObject({ time: '2026-12-20T10:00:00Z', setupCode: 'V20', version: 2, entry: 101, sl: 95, tp: 110, r: 1.5, closedAt: '2026-12-21T00:00:00Z', status: 'TP' });
  });

  it('mapper_readsGrade', () => {
    const mapped = toSignal({ ...raw, grade: { level: 'STRONG', comment: 'e2e-tradebot-ai-flows-grade', gradedAt: '2026-12-20T12:00:00Z' } }) as unknown as Record<string, unknown>;
    expect(mapped['grade'])
      .toEqual({ level: 'STRONG', comment: 'e2e-tradebot-ai-flows-grade' });
  });

  it('trạng thái suy từ status + outcome', () => {
    const state = (status: string, outcome: string | null) => toSignal({ ...raw, status, outcome: outcome ? { state: outcome } : null }).status;
    expect([state('PENDING_ENTRY', null), state('ENTERED', 'OPEN'), state('ENTERED', 'LOSS'), state('ENTERED', 'TIME_EXIT'), state('INVALIDATED', null), state('EXPIRED', null)])
      .toEqual(['PENDING_ENTRY', 'ENTERED', 'SL', 'TIME_EXIT', 'CANCELLED', 'EXPIRED']);
  });

  it('bộ lọc gửi đúng tên tham số của BE', () => {
    expect(toSignalParams({ setupCode: 'V20', instrumentId: 'BINANCE_UM:BTCUSDT', status: 'PENDING_ENTRY,ENTERED', page: 1, size: 20 }))
      .toEqual({ setup: 'V20', instrument: 'BINANCE_UM:BTCUSDT', status: 'PENDING_ENTRY,ENTERED', page: 1, size: 20 });
    expect(toSignalParams({ status: 'TP' })).toEqual({ outcome: 'WIN' });
    expect(toSignalParams({ status: 'SL' })).toEqual({ outcome: 'LOSS' });
    expect(toSignalParams({ side: 'SELL' })).toEqual({ side: 'SELL' });
  });
});

describe('hợp đồng BE: lệnh và phân tích lệnh thua', () => {
  it('lệnh đọc sl/tp và suy nhóm từ context', () => {
    const t = toTradeDetail({ n: 1, instrumentId: 'BINANCE_UM:AVAXUSDT', side: 'BUY', entry: 12.1, sl: 11.7, tp: 13.1, exit: 11.7, r: -1, context: { htfTrend: 'DOWN', volRegime: 'LOW', hourUtc: 15, dow: 'WED' } });
    expect([t.sl, t.tp]).toEqual([11.7, 13.1]);
    expect(t.groups.map((g) => `${g.dimension}=${g.bucket}`)).toEqual(['htfTrend=DOWN', 'volRegime=LOW', 'dow=WED', 'hourUtc=15']);
  });

  it('dimensions là map, finding dùng value', () => {
    const a = toLossAnalysis({
      trades: 375, overallAvgR: 0.31,
      dimensions: { exitReason: [{ value: 'SL', trades: 146, winRatePct: 0, avgR: -1.06, totalR: -154.7, pctOfLosses: 90.1 }] },
      findings: [{ dimension: 'exitReason', value: 'SL', trades: 146, avgR: -1.06, overallAvgR: 0.31, differenceR: -1.37 }],
    });
    expect(a.dimensions).toEqual([{ dimension: 'exitReason', groups: [{ bucket: 'SL', label: 'SL', count: 146, winRatePct: 0, avgR: -1.06, totalR: -154.7, shareOfLossesPct: 90.1 }] }]);
    expect(a.findings[0]).toMatchObject({ dimension: 'exitReason', bucket: 'SL', trades: 146, avgR: -1.06, overallAvgR: 0.31 });
  });
});

describe('hợp đồng BE: lần chạy', () => {
  it('dùng cờ pass của check, ổn định tham số tính từ cv', () => {
    const run = toRun({
      id: 'run_1', setup: { code: 'A', version: 1 }, status: 'DONE',
      result: {
        checks: [{ code: 'worstYearPct', label: 'worstYearPct', op: 'GTE', threshold: -10, actual: 14.6, pass: true }],
        metrics: METRICS,
        stability: [{ param: 'sl.atrMult', values: [2.6, 2.2], cv: 0.08 }],
        yearly: [{ year: 2023, returnPct: 70.1, maxDdPct: 6.1, trades: 92 }],
      },
    });
    expect(run.checks[0]).toMatchObject({ key: 'worstYearPct', op: 'GTE', pass: true });
    expect(run.metrics?.stability).toEqual([{ param: 'sl.atrMult', chosen: 2.2, stability: 0.92 }]);
    expect(run.metrics?.byYear[0].totalR).toBeNull();
  });

  it('dòng danh sách (số liệu phẳng) vẫn có tóm tắt', () => {
    const run = toRun({ runId: 'run_1', setupCode: 'A', version: 1, status: 'DONE', pass: true, cagrPct: 32.2, maxDrawdownPct: 14.8, profitableInstrumentsPct: 100, stability: 0.92, failedChecks: [] });
    expect(run.summary).toMatchObject({ cagrPct: 32.2, maxDrawdownPct: 14.8, profitableInstrumentsPct: 100, paramStability: 0.92 });
  });
});

describe('hợp đồng BE: phiên thử nghiệm', () => {
  const raw = { id: 'exp_1', title: 't', status: 'OPEN', budget: { maxRuns: 200, used: 1, maxConcurrent: 4 }, notes: [], createdAt: '2026-12-20T16:31:53Z' };

  it('BE không trả runsSummary/draftSetups thì web để null, không bịa số 0', () => {
    expect(toExperiment(raw).runsSummary).toBeNull();
    expect(toExperimentDetail(raw).draftSetups).toBeNull();
  });
});

describe('hợp đồng BE: thảo luận', () => {
  const thread = (type: string, ref: string, params: Record<string, unknown>) => toThread({ id: 't', anchor: { type, ref, params } }).anchor;

  it('đọc vị trí neo từ params', () => {
    expect(thread('TRADE', 'BINANCE_UM:BTCUSDT#3', { instrumentId: 'BINANCE_UM:BTCUSDT', tradeNo: 3 }).ref).toEqual({ instrumentId: 'BINANCE_UM:BTCUSDT', tradeNo: 3 });
    expect(thread('REVIEW_ITEM', 'rev_1#w1', { reviewId: 'rev_1', itemId: 'w1' }).ref).toEqual({ reviewId: 'rev_1', reviewItemId: 'w1' });
    expect(thread('RUN', 'run_1', { runId: 'run_1' }).ref).toEqual({});
  });

  it('gửi vị trí neo dạng chuỗi đúng quy ước BE', () => {
    const wire = (type: string, ref: Record<string, string | number>, reviewId?: string) => toWireAnchor({ type: type as never, ref }, 'run_1', reviewId).ref;
    expect([
      wire('RUN', {}),
      wire('REVIEW_ITEM', { reviewItemId: 'w1' }, 'rev_1'),
      wire('LOSS_GROUP', { dimension: 'volRegime', bucket: 'HIGH' }),
      wire('TRADE', { instrumentId: 'BINANCE_UM:BTCUSDT', tradeNo: 3 }),
      wire('WINDOW', { windowIndex: 2 }),
      wire('INSTRUMENT', { instrumentId: 'BINANCE_UM:BTCUSDT' }),
    ]).toEqual(['run_1', 'rev_1#w1', 'volRegime=HIGH', 'BINANCE_UM:BTCUSDT#3', '2', 'BINANCE_UM:BTCUSDT']);
  });

  it('ghi chú: danh sách phân trang, người tạo là đối tượng', () => {
    const dto = { id: 'n1', setupCode: 'A', threadId: 'thr_1', conclusion: 'c', createdBy: { type: 'USER', name: 'lamld' }, createdAt: '2026-12-20T00:00:00Z' };
    expect(toNotes({ data: [dto], metadata: {} })).toEqual([toNote(dto)]);
    expect(toNote(dto).sourceThreadId).toBe('thr_1');
  });
});
