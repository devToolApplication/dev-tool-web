import { describe, expect, it } from 'vitest';
import { toCatalogEntry } from './catalog.mapper';

const raw = (properties: Record<string, unknown>, schemaExtra: Record<string, unknown> = {}) => ({
  name: 'X',
  concepts: ['C'],
  facts: [],
  params: { properties, ...schemaExtra },
});

describe('toCatalogEntry', () => {
  it('giữ tham số số cũ: min, max, default', () => {
    const p = toCatalogEntry(raw({ lookback: { type: 'integer', minimum: 5, maximum: 100, default: 20 } })).params[0];
    expect(p).toMatchObject({ name: 'lookback', kind: 'integer', min: 5, max: 100, default: 20, defaultValue: 20, step: null });
  });

  it('đọc multipleOf thành step cho kiểu number', () => {
    const p = toCatalogEntry(raw({ ratio: { type: 'number', minimum: 0.5, maximum: 10, multipleOf: 0.5, default: 2 } })).params[0];
    expect(p).toMatchObject({ kind: 'number', step: 0.5 });
  });

  it('giữ tham số enum với values và defaultValue chuỗi', () => {
    const p = toCatalogEntry(raw({ mode: { type: 'string', enum: ['A', 'B'], default: 'A' } })).params[0];
    expect(p).toMatchObject({ kind: 'enum', values: ['A', 'B'], defaultValue: 'A', min: null, max: null, default: null });
  });

  it('giữ enumList với values lấy từ items.enum', () => {
    const p = toCatalogEntry(raw({ tfs: { type: 'array', items: { type: 'string', enum: ['M15', 'H1'] }, default: ['M15'] } })).params[0];
    expect(p).toMatchObject({ kind: 'enumList', values: ['M15', 'H1'], defaultValue: ['M15'] });
  });

  it('giữ integerList với min max lấy từ items', () => {
    const p = toCatalogEntry(raw({ periods: { type: 'array', items: { type: 'integer', minimum: 5, maximum: 50 } } })).params[0];
    expect(p).toMatchObject({ kind: 'integerList', min: 5, max: 50 });
  });

  it('đánh dấu required theo mảng required của schema', () => {
    const e = toCatalogEntry(raw({ a: { type: 'integer' }, b: { type: 'integer' } }, { required: ['a'] }));
    expect(e.params.map((p) => [p.name, p.required])).toEqual([
      ['a', true],
      ['b', false],
    ]);
  });

  it('đọc allOf if/then thành conditionals', () => {
    const e = toCatalogEntry(
      raw({ mode: { type: 'string', enum: ['CROSS_ABOVE', 'ABOVE'] }, crossMode: { type: 'string', enum: ['x'] } }, {
        allOf: [{ if: { properties: { mode: { enum: ['CROSS_ABOVE', 'CROSS_BELOW'] } } }, then: { required: ['crossMode'] } }],
      }),
    );
    expect(e.conditionals).toEqual([{ whenParam: 'mode', whenIn: ['CROSS_ABOVE', 'CROSS_BELOW'], require: ['crossMode'] }]);
  });

  it('không có allOf thì conditionals rỗng', () => {
    expect(toCatalogEntry(raw({})).conditionals).toEqual([]);
  });
});
