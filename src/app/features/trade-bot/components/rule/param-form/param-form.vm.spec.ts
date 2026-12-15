import { describe, expect, it } from 'vitest';
import type { CatalogEntry, CatalogParam } from '../../../models/rule/rule.model';
import { applyConditionals, buildParamFields, formatIntegerList, parseIntegerList, setParam } from './param-form.vm';

const p = (over: Partial<CatalogParam>): CatalogParam => ({ name: 'x', kind: 'number', min: null, max: null, default: null, step: null, values: [], required: false, defaultValue: undefined, ...over });
const entry = (params: CatalogParam[], conditionals: CatalogEntry['conditionals'] = []): CatalogEntry => ({ evaluator: 'E', concept: 'C', description: '', params, conditionals, facts: [] });
const first = (e: CatalogEntry, v: Record<string, unknown>) => buildParamFields(e, v)[0];

describe('param-form.vm', () => {
  it('ô số rỗng bị bỏ khỏi params', () => {
    expect(setParam({ x: 5, y: 1 }, 'x', null)).toEqual({ y: 1 });
    expect(setParam({ x: 5 }, 'x', '')).toEqual({});
    expect(setParam({ x: 5 }, 'x', undefined)).toEqual({});
  });

  it('giá trị 0 được giữ', () => {
    expect(setParam({}, 'x', 0)).toEqual({ x: 0 });
  });

  it('không đổi params gốc (bất biến)', () => {
    const src = { x: 1 };
    setParam(src, 'x', 2);
    expect(src).toEqual({ x: 1 });
  });

  it('NaN được giữ và báo lỗi', () => {
    const params = setParam({}, 'x', Number.NaN);
    expect(first(entry([p({})]), params).error?.key).toBe('tradeBot.setupCreate.param.nan');
  });

  it('dưới min / trên max báo lỗi kèm biên', () => {
    const e = entry([p({ min: 5, max: 10 })]);
    expect(first(e, { x: 4 }).error).toEqual({ key: 'tradeBot.setupCreate.param.belowMin', values: { min: 5 } });
    expect(first(e, { x: 11 }).error).toEqual({ key: 'tradeBot.setupCreate.param.aboveMax', values: { max: 10 } });
    expect(first(e, { x: 5 }).error).toBeNull();
  });

  it('không khớp step báo lỗi, khớp thì không', () => {
    const e = entry([p({ kind: 'integer', min: 5, step: 5 })]);
    expect(first(e, { x: 12 }).error?.key).toBe('tradeBot.setupCreate.param.step');
    expect(first(e, { x: 15 }).error).toBeNull();
  });

  it('step thập phân không bị sai số dấu phẩy động', () => {
    const e = entry([p({ min: 0, step: 0.1 })]);
    expect(first(e, { x: 0.3 }).error).toBeNull();
  });

  it('tham số bắt buộc còn thiếu báo lỗi required', () => {
    expect(first(entry([p({ required: true })]), {}).error?.key).toBe('tradeBot.setupCreate.param.required');
  });

  it('PRICE_MA mode CROSS_ABOVE bắt buộc crossMode', () => {
    const e = entry([p({ name: 'mode', kind: 'enum', values: ['ABOVE', 'CROSS_ABOVE'] }), p({ name: 'crossMode', kind: 'enum', values: ['CLOSE'] })], [{ whenParam: 'mode', whenIn: ['CROSS_ABOVE', 'CROSS_BELOW'], require: ['crossMode'] }]);
    expect(applyConditionals(e, { mode: 'CROSS_ABOVE' })).toEqual(['crossMode']);
    const fields = buildParamFields(e, { mode: 'CROSS_ABOVE' });
    expect(fields[1].required).toBe(true);
    expect(fields[1].error?.key).toBe('tradeBot.setupCreate.param.required');
  });

  it('PRICE_MA mode khác không bắt buộc crossMode', () => {
    const e = entry([p({ name: 'mode', kind: 'enum' }), p({ name: 'crossMode', kind: 'enum' })], [{ whenParam: 'mode', whenIn: ['CROSS_ABOVE'], require: ['crossMode'] }]);
    expect(applyConditionals(e, { mode: 'ABOVE' })).toEqual([]);
    expect(buildParamFields(e, { mode: 'ABOVE' })[1].required).toBe(false);
  });

  it('enumList lấy values làm option và đọc giá trị mảng', () => {
    const f = first(entry([p({ kind: 'enumList', values: ['M15', 'H1'] })]), { x: ['H1'] });
    expect(f.options).toEqual([{ label: 'M15', value: 'M15' }, { label: 'H1', value: 'H1' }]);
    expect(f.value).toEqual(['H1']);
  });

  it('enum có giá trị ngoài values báo lỗi', () => {
    expect(first(entry([p({ kind: 'enum', values: ['A'] })]), { x: 'Z' }).error?.key).toBe('tradeBot.setupCreate.param.notAllowed');
  });

  it('integerList: phần tử không phải số hoặc ngoài biên báo lỗi', () => {
    const e = entry([p({ kind: 'integerList', min: 1, max: 5 })]);
    expect(first(e, { x: [1, 9] }).error?.key).toBe('tradeBot.setupCreate.param.aboveMax');
    expect(first(e, { x: [1, 2] }).error).toBeNull();
  });

  it('parseIntegerList tách dấu phẩy, giữ NaN cho phần tử sai', () => {
    expect(parseIntegerList('1, 2 ,3')).toEqual([1, 2, 3]);
    expect(parseIntegerList('')).toEqual([]);
    expect(parseIntegerList('4, x')[1]).toBeNaN();
    expect(formatIntegerList([1, 2])).toBe('1, 2');
    expect(formatIntegerList(undefined)).toBe('');
  });
});
