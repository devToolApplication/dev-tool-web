import { describe, expect, it } from 'vitest';
import { evidenceTarget } from './evidence-navigation';
import type { Evidence } from '../models/review/review.model';

const ev = (type: string, params: Record<string, string | number>): Evidence => ({ type, label: 'x', count: null, params });

describe('evidenceTarget (REQ-022)', () => {
  it('TRADES_FILTER → tab lệnh với bộ lọc', () => {
    const t = evidenceTarget(ev('TRADES_FILTER', { exitReason: 'SL' }), 'r1');
    expect(t).toEqual({ kind: 'link', link: { path: '/trade-bot/runs/r1', queryParams: { tab: 'trades', exitReason: 'SL' } } });
  });
  it('LOSS_GROUP → tab loss với dimension+bucket', () => {
    const t = evidenceTarget(ev('LOSS_GROUP', { dimension: 'volRegime', bucket: 'HIGH' }), 'r1');
    expect(t).toMatchObject({ kind: 'link', link: { queryParams: { tab: 'loss', dimension: 'volRegime', bucket: 'HIGH' } } });
  });
  it('LOSS_GROUP thiếu bucket → null', () => {
    expect(evidenceTarget(ev('LOSS_GROUP', { dimension: 'volRegime' }), 'r1')).toBeNull();
  });
  it('TRADE → mở ngăn lệnh; tradeNo không hợp lệ → null', () => {
    expect(evidenceTarget(ev('TRADE', { instrumentId: 'ETHUSDT', tradeNo: 217 }), 'r1')).toEqual({ kind: 'trade', instrumentId: 'ETHUSDT', tradeNo: 217 });
    expect(evidenceTarget(ev('TRADE', { instrumentId: 'ETHUSDT', tradeNo: 'abc' }), 'r1')).toBeNull();
    expect(evidenceTarget(ev('TRADE', { tradeNo: 1 }), 'r1')).toBeNull();
  });
  it('WINDOW → tab metrics; INSTRUMENT → tab instruments', () => {
    expect(evidenceTarget(ev('WINDOW', { windowIndex: 3 }), 'r1')).toMatchObject({ link: { queryParams: { tab: 'metrics', window: '3' } } });
    expect(evidenceTarget(ev('INSTRUMENT', { instrumentId: 'BTCUSDT' }), 'r1')).toMatchObject({ link: { queryParams: { tab: 'instruments', instrument: 'BTCUSDT' } } });
  });
  it('CHART_RANGE → màn Chart kèm run', () => {
    expect(evidenceTarget(ev('CHART_RANGE', { instrumentId: 'BTCUSDT', tf: 'H1' }), 'r1')).toMatchObject({ link: { path: '/trade-bot/chart', queryParams: { instrumentId: 'BTCUSDT', runId: 'r1', tf: 'H1' } } });
  });
  it('type lạ → null', () => {
    expect(evidenceTarget(ev('FOO', {}), 'r1')).toBeNull();
  });
});
