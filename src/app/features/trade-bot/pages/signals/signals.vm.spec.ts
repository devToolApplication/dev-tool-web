import { describe, expect, it } from 'vitest';
import type { LiveSummaryRow, Signal } from '../../models/signal/signal.model';
import { SIGNALS_PAGE_SIZE, buildSignalsTableConfig, criteriaFromQuery, liveTone, matchesCriteria, planText, priceBar, toSignalChartModel } from './signals.vm';

const sig = (o: Partial<Signal> = {}): Signal => ({ id: 's1', time: '2026-01-01T00:00:00Z', setupCode: 'S1', version: 1, instrumentId: 'BTCUSDT', side: 'SELL', status: 'PENDING_ENTRY', entry: 100, sl: 102, tp: 96, price: 99, r: null, closedAt: null, ...o });
const q = (o: Record<string, string>) => ({ get: (k: string) => o[k] ?? null });
const row = (o: Partial<LiveSummaryRow>): LiveSummaryRow => ({ setupCode: 'S1', version: 1, liveWinRatePct: 50, oosWinRatePct: 50, liveAvgR: 0.2, oosAvgR: 0.2, signals: 10, totalR: 2, ...o });

describe('signals.vm', () => {
  it('criteriaFromQuery đọc lọc và trang, bỏ giá trị lạ', () => {
    expect(criteriaFromQuery(q({ setupCode: 'S1', side: 'BUY', page: '2' }))).toMatchObject({ setupCode: 'S1', side: 'BUY', page: 2, size: SIGNALS_PAGE_SIZE });
    expect(criteriaFromQuery(q({ side: 'X', page: '-3' }))).toMatchObject({ side: null, page: 0 });
  });
  it('matchesCriteria', () => {
    expect(matchesCriteria(sig(), {})).toBe(true);
    expect(matchesCriteria(sig(), { setupCode: 'S2' })).toBe(false);
    expect(matchesCriteria(sig(), { status: 'ENTERED,TP' })).toBe(false);
    expect(matchesCriteria(sig(), { status: 'PENDING_ENTRY', side: 'SELL', instrumentId: 'BTCUSDT' })).toBe(true);
  });
  it('planText "vào · SL · TP", TP trống → —', () => {
    expect(planText(sig())).toBe('100 · 102 · 96');
    expect(planText(sig({ tp: null }))).toBe('100 · 102 · —');
  });
  it('priceBar kẹp 0–100 và xử lý biên bằng nhau', () => {
    const b = priceBar(sig());
    expect(b.sl).toBe(100);
    expect(b.tp).toBe(0);
    expect(b.entry).toBeGreaterThan(0);
    expect(priceBar(sig({ entry: 5, sl: 5, tp: 5, price: null })).entry).toBe(50);
  });
  it('liveTone: lệch xấu → danger, tốt hơn → ok', () => {
    expect(liveTone(row({ liveWinRatePct: 40 }))).toBe('danger');
    expect(liveTone(row({ liveAvgR: 0 }))).toBe('danger');
    expect(liveTone(row({ liveWinRatePct: 55, liveAvgR: 0.3 }))).toBe('ok');
    expect(liveTone(row({ liveWinRatePct: null, oosWinRatePct: null }))).toBe('neutral');
  });
  it('cấu hình bảng có cột kế hoạch mono và R tô màu', () => {
    const cfg = buildSignalsTableConfig();
    expect(cfg.rowKey(sig())).toBe('s1');
    expect(cfg.columns.find((c) => c.key === 'plan')?.value?.(sig())).toBe('100 · 102 · 96');
    expect(cfg.columns.find((c) => c.key === 'r')?.tone?.(sig({ r: -1 }))).toBe('danger');
  });
  it('toSignalChartModel: SL/TP/Entry và marker theo hướng', () => {
    const m = toSignalChartModel([{ t: 1000, o: 1, h: 2, l: 0.5, c: 1.5, v: 3 }], sig({ side: 'BUY' }));
    expect(m.bars[0].time).toBe(1);
    expect(m.lines.map((l) => l.id)).toEqual(['entry', 'sl', 'tp']);
    expect(m.markers[0].shape).toBe('arrowUp');
  });
});
