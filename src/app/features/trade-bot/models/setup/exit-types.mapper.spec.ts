import { describe, expect, it } from 'vitest';
import { toExitTypes } from './exit-types.mapper';

const bounds = (min: number | null, max: number | null, step: number | null, values: string[] = []) => ({ min, max, step, values });

describe('toExitTypes', () => {
  it('đổi stopLoss, takeProfit, timeExit, guards, entry theo ExitTypeResponse', () => {
    const r = toExitTypes({
      stopLoss: [{ type: 'SWING', params: { lookbackBars: bounds(3, 200, 1) } }],
      takeProfit: [{ type: 'RR', params: { ratio: bounds(0.5, 10, 0.5) } }],
      timeExit: { type: 'TIME_EXIT', params: { maxBars: bounds(1, 500, 1) } },
      guards: { minSlAtr: bounds(null, null, null) },
      entry: 'NEXT_OPEN',
    });
    expect(r.stopLoss).toEqual([{ type: 'SWING', params: { lookbackBars: { min: 3, max: 200, step: 1, values: [] } } }]);
    expect(r.takeProfit[0].params['ratio']).toEqual({ min: 0.5, max: 10, step: 0.5, values: [] });
    expect(r.timeExit.type).toBe('TIME_EXIT');
    expect(r.entry).toBe('NEXT_OPEN');
  });

  it('bounds thiếu giá trị thành null và values rỗng', () => {
    const r = toExitTypes({ stopLoss: [], takeProfit: [], timeExit: { type: 'T', params: {} }, guards: { g: {} }, entry: 'E' });
    expect(r.guards['g']).toEqual({ min: null, max: null, step: null, values: [] });
  });

  it('dữ liệu rỗng không ném lỗi', () => {
    expect(toExitTypes(null)).toEqual({ stopLoss: [], takeProfit: [], timeExit: { type: '', params: {} }, guards: {}, entry: '' });
  });
});
