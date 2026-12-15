import { describe, expect, it } from 'vitest';
import type { ExitTypeDef, ParamBounds } from '../../../models/setup/exit-types.model';
import { boundsFields, exitFields, setBlockParam, switchExitType } from './exit-form.vm';

const b = (over: Partial<ParamBounds> = {}): ParamBounds => ({ min: null, max: null, step: null, values: [], ...over });
const atr: ExitTypeDef = { type: 'ATR', params: { atrMult: b({ min: 0.5, max: 5, step: 0.1 }), mode: b({ values: ['A', 'B'] }) } };

describe('exit-form.vm', () => {
  it('trường lấy từ exit-types: số có biên, có values thì là enum', () => {
    const f = exitFields(atr, { type: 'ATR', atrMult: 9 });
    expect(f.map((x) => [x.name, x.kind])).toEqual([['atrMult', 'number'], ['mode', 'enum']]);
    expect(f[0].max).toBe(5);
    expect(f[0].error?.key).toBe('tradeBot.setupCreate.param.aboveMax');
    expect(f[1].options.map((o) => o.value)).toEqual(['A', 'B']);
  });

  it('không chọn loại → không có trường', () => {
    expect(exitFields(undefined, null)).toEqual([]);
  });

  it('đổi loại chỉ giữ type, bỏ tham số của loại cũ', () => {
    expect(switchExitType({ type: 'ATR', atrMult: 2 }, 'SWING')).toEqual({ type: 'SWING' });
    expect(switchExitType({ type: 'ATR' }, null)).toBeNull();
  });

  it('setBlockParam bỏ ô rỗng, giữ 0 và giữ type', () => {
    expect(setBlockParam({ type: 'ATR', atrMult: 2 }, 'atrMult', null)).toEqual({ type: 'ATR' });
    expect(setBlockParam({ type: 'ATR' }, 'atrMult', 0)).toEqual({ type: 'ATR', atrMult: 0 });
  });

  it('khối không type (timeExit/guards): rỗng hết → null', () => {
    expect(setBlockParam(null, 'maxBars', 48)).toEqual({ maxBars: 48 });
    expect(setBlockParam({ maxBars: 48 }, 'maxBars', null)).toBeNull();
  });

  it('guards hiện biên min/max của từng trường', () => {
    const f = boundsFields({ minRr: b({ min: 0.5, max: 10 }) }, null);
    expect(f[0]).toMatchObject({ name: 'minRr', min: 0.5, max: 10 });
  });
});
