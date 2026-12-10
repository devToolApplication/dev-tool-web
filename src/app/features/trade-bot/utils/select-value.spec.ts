import { describe, expect, it } from 'vitest';
import { toFiniteNumber, toNumberOrNull, toOneOf, toStringOrNull } from './select-value';

describe('select-value', () => {
  it('toStringOrNull giữ null, đổi số sang chuỗi', () => {
    expect(toStringOrNull(null)).toBeNull();
    expect(toStringOrNull(3)).toBe('3');
    expect(toStringOrNull('a')).toBe('a');
  });

  it('toNumberOrNull bỏ chuỗi rỗng, boolean và giá trị không phải số', () => {
    expect(toNumberOrNull('')).toBeNull();
    expect(toNumberOrNull(true)).toBeNull();
    expect(toNumberOrNull('x')).toBeNull();
    expect(toNumberOrNull('7')).toBe(7);
    expect(toNumberOrNull(0)).toBe(0);
  });

  it('toOneOf chỉ nhận giá trị trong tập', () => {
    expect(toOneOf('tree', ['json', 'tree'] as const)).toBe('tree');
    expect(toOneOf('x', ['json', 'tree'] as const)).toBeNull();
    expect(toOneOf(null, ['json'] as const)).toBeNull();
  });

  it('toFiniteNumber nhận số và chuỗi số; loại null, rỗng, boolean, NaN', () => {
    expect(toFiniteNumber('3')).toBe(3);
    expect(toFiniteNumber(0)).toBe(0);
    for (const v of [null, undefined, '', true, 'x', NaN]) expect(toFiniteNumber(v), String(v)).toBeNull();
  });
});
