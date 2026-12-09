import { describe, expect, it } from 'vitest';
import { toReview } from './review/review.mapper';
import { toSetupRow } from './setup/setup.mapper';
import { toThread } from './thread/thread.mapper';
import { toRun } from './run/run.mapper';
import { oneOf } from './status';

describe('mappers', () => {
  it('toSetupRow: deltaVsPrevious thiếu → null', () => {
    const row = toSetupRow({ code: 'A', side: 'SELL', status: 'DRAFT', latestRun: { runId: 'r', status: 'DONE' } });
    expect(row.latestRun?.deltaVsPrevious).toBeNull();
    expect(row.live30d).toBeNull();
  });

  it('toSetupRow: số thiếu giữ null, không đổi thành 0', () => {
    const row = toSetupRow({ code: 'A', latestRun: { runId: 'r' } });
    expect(row.latestRun?.cagrPct).toBeNull();
    expect(row.latestRun?.totalTrades).toBeNull();
  });

  it('toReview: item thiếu change → UNCHANGED, previousText → null', () => {
    const r = toReview({ id: 'x', sections: { weaknesses: [{ id: 'w', text: 't' }] } });
    expect(r.sections.weaknesses[0].change).toBe('UNCHANGED');
    expect(r.sections.weaknesses[0].previousText).toBeNull();
    expect(r.sections.strengths).toEqual([]);
  });

  it('toThread: thiếu aiConclusion → null', () => {
    expect(toThread({ id: 't', status: 'AWAITING_AI', messages: [] }).aiConclusion).toBeNull();
  });

  it('toThread: status lạ về AWAITING_AI', () => {
    expect(toThread({ id: 't', status: 'WTF' }).status).toBe('AWAITING_AI');
  });

  it('toRun: summary thiếu → null', () => {
    const run = toRun({ runId: 'r', status: 'RUNNING' });
    expect(run.summary).toBeNull();
    expect(run.metrics).toBeNull();
    expect(run.pass).toBeNull();
  });

  it('oneOf chặn giá trị lạ', () => {
    expect(oneOf(['A', 'B'] as const, 'C')).toBeNull();
    expect(oneOf(['A', 'B'] as const, 'A')).toBe('A');
  });
});
