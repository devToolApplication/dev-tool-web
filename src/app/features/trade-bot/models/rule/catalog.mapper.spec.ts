import { describe, expect, it } from 'vitest';
import { toCatalogEntry } from './catalog.mapper';

const entry = (properties: Record<string, unknown>) => toCatalogEntry({ name: 'X', concepts: ['c'], params: { properties }, facts: [] });

describe('catalog.mapper', () => {
  it('tham số số giữ min/max/bước/mặc định', () => {
    const [p] = entry({ zoneWidthAtr: { type: 'number', minimum: 0.1, maximum: 1, multipleOf: 0.1, default: 0.3 } }).params;
    expect(p).toEqual({ name: 'zoneWidthAtr', kind: 'number', min: 0.1, max: 1, step: 0.1, values: [], default: 0.3 });
  });

  it('tham số chọn một lấy danh sách enum và mặc định chữ', () => {
    const [p] = entry({ sweepClose: { type: 'string', enum: ['INSIDE', 'OUTSIDE'], default: 'INSIDE' } }).params;
    expect(p).toMatchObject({ kind: 'choice', values: ['INSIDE', 'OUTSIDE'], default: 'INSIDE', min: null, max: null });
  });

  it('tham số danh sách lấy giá trị cho phép từ items, mặc định là mảng', () => {
    const [days, hours] = entry({
      daysOfWeek: { type: 'array', items: { type: 'string', enum: ['MON', 'TUE'] }, default: ['MON', 'TUE'] },
      hoursUtc: { type: 'array', items: { type: 'integer', minimum: 0, maximum: 23 }, default: [0, 1] },
    }).params;
    expect(days).toMatchObject({ kind: 'list', values: ['MON', 'TUE'], default: ['MON', 'TUE'] });
    expect(hours).toMatchObject({ kind: 'list', values: [], min: 0, max: 23, default: [0, 1] });
  });
});
