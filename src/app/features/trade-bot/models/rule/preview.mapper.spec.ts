import { describe, expect, it } from 'vitest';
import { parsePreviewRef, toInstrumentId, toPreviewBody, toPreviewResult } from './preview.mapper';

const req = { instrumentId: 'BTCUSDT', tf: 'H1', from: Date.UTC(2026, 0, 1), to: Date.UTC(2026, 0, 2) };

describe('preview.mapper', () => {
  it('bổ sung nguồn cho mã coin trần', () => {
    expect(toInstrumentId('BTCUSDT')).toBe('BINANCE_UM:BTCUSDT');
    expect(toInstrumentId('BINANCE_UM:ETHUSDT')).toBe('BINANCE_UM:ETHUSDT');
  });

  it('tách ref CODE@N, thiếu @N thì version null', () => {
    expect(parsePreviewRef('RS@3')).toEqual({ code: 'RS', version: 3 });
    expect(parsePreviewRef('RS')).toEqual({ code: 'RS', version: null });
  });

  it('spec rule được bọc alias, mốc thời gian là ISO', () => {
    const body = toPreviewBody({ ...req, spec: { kind: 'ATOMIC', evaluator: 'x', params: {} } }, 'rule', null);
    expect(body).toEqual({
      instrumentId: 'BINANCE_UM:BTCUSDT',
      from: '2026-01-01T00:00:00.000Z',
      to: '2026-01-02T00:00:00.000Z',
      spec: { kind: 'RULE', rule: { alias: 'preview', rule: { kind: 'ATOMIC', evaluator: 'x', params: {} } } },
    });
  });

  it('spec setup gửi nguyên, ref gửi dạng đối tượng', () => {
    expect(toPreviewBody({ ...req, spec: { code: 'S' } }, 'setup', null)['spec']).toEqual({ kind: 'SETUP', setup: { code: 'S' } });
    expect(toPreviewBody({ ...req, ref: 'RS' }, 'rule', 2)['ref']).toEqual({ kind: 'RULE', code: 'RS', version: 2 });
  });

  it('chuyển nodes/matches của BE sang branches/points', () => {
    const r = toPreviewResult({
      barsScanned: 24, elapsedMs: 5, matches: [{}, {}], strongestFilter: { alias: 'a', kept: 1, of: 2 },
      nodes: [{ alias: 'a', timeframe: 'H1', kind: 'CONDITION', count: 4, truePct: 50, barTimes: ['2026-01-01T00:00:00Z'] }],
      overlays: { levels: [], pivots: [{ time: '2026-01-01T01:00:00Z', price: 10 }] },
    });
    expect(r).toMatchObject({ matches: 2, scannedBars: 24, durationMs: 5, strongestFilter: 'a' });
    expect(r.branches[0]).toMatchObject({ alias: 'a', kind: 'condition', matches: 4, truePct: 50 });
    expect(r.points['a']).toEqual([Date.UTC(2026, 0, 1)]);
    expect(r.pivots[0]).toEqual({ time: Date.UTC(2026, 0, 1, 1), price: 10 });
  });
});
