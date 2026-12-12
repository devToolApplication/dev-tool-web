import { describe, expect, it } from 'vitest';
import { toLiveVsBacktest, toVersionDetail } from './setup.mapper';

describe('setup mapper (BE shapes)', () => {
  it('toVersionDetail: SetupResponse → spec bỏ siêu dữ liệu, latestVersion lấy từ version', () => {
    const d = toVersionDetail({ code: 'S', version: 3, status: 'DRAFT', side: 'BUY', origin: {}, approval: null, createdAt: 'x', triggerTimeframe: 'H1', rule: { kind: 'ATOMIC' } });
    expect(d).toMatchObject({ code: 'S', side: 'BUY', status: 'DRAFT', latestVersion: 3 });
    expect(d.spec).toEqual({ code: 'S', side: 'BUY', triggerTimeframe: 'H1', rule: { kind: 'ATOMIC' } });
  });

  it('toVersionDetail vẫn nhận dạng cũ có spec/latestVersion', () => {
    expect(toVersionDetail({ code: 'S', side: 'SELL', status: 'APPROVED', latestVersion: 2, spec: { a: 1 } }).spec).toEqual({ a: 1 });
  });

  it('toLiveVsBacktest: live/backtestOos của BE thành các dòng so sánh', () => {
    const r = toLiveVsBacktest({ live: { trades: 12, winRatePct: 40, expectancyR: 0.2, totalR: 2.4 }, backtestOos: { trades: 50, winRatePct: 45, expectancyR: 0.3, totalR: 15 } });
    expect(r.signals).toBe(12);
    expect(r.rows).toEqual([
      { metric: 'winRatePct', live: 40, outOfSample: 45 },
      { metric: 'avgR', live: 0.2, outOfSample: 0.3 },
      { metric: 'totalR', live: 2.4, outOfSample: 15 },
    ]);
  });

  it('toLiveVsBacktest: chưa có backtestOos thì cột ngoài mẫu là null', () => {
    const r = toLiveVsBacktest({ live: { trades: 0, winRatePct: 0, expectancyR: 0, totalR: 0 }, backtestOos: null });
    expect(r.rows.every((x) => x.outOfSample === null)).toBe(true);
  });

  it('toLiveVsBacktest vẫn nhận {signals, rows} cũ', () => {
    expect(toLiveVsBacktest({ signals: 5, rows: [{ metric: 'totalR', live: 1, outOfSample: 2 }] }).signals).toBe(5);
  });
});
