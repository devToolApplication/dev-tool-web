import { describe, expect, it } from 'vitest';
import { priceText } from './price-text';

describe('priceText', () => {
  it('giữ số nguyên, làm tròn tối đa 4 chữ số thập phân, có dấu phẩy hàng nghìn', () => {
    expect(priceText(100)).toBe('100');
    expect(priceText(99.98765432109876)).toBe('99.9877');
    expect(priceText(43210.5)).toBe('43,210.5');
  });
});
