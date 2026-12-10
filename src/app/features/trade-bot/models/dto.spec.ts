import { describe, expect, it } from 'vitest';
import { dto, dtoList, list, numOr0, strOrNull } from './dto';

describe('dto helpers', () => {
  it('dto: object giữ nguyên; null, mảng, chuỗi → {}', () => {
    expect(dto({ a: 1 })).toEqual({ a: 1 });
    expect(dto(null)).toEqual({});
    expect(dto([1])).toEqual({});
    expect(dto('x')).toEqual({});
  });
  it('dtoList: chỉ giữ phần tử là object; không phải mảng → []', () => {
    expect(dtoList([{ a: 1 }, 2, null, [3]])).toEqual([{ a: 1 }]);
    expect(dtoList(undefined)).toEqual([]);
  });
  it('list: mảng giữ nguyên, còn lại → []', () => {
    expect(list<number>([1, 2])).toEqual([1, 2]);
    expect(list<number>({})).toEqual([]);
  });
  it('numOr0 / strOrNull', () => {
    expect(numOr0(5)).toBe(5);
    expect(numOr0('5')).toBe(0);
    expect(strOrNull('a')).toBe('a');
    expect(strOrNull(1)).toBeNull();
  });
});
