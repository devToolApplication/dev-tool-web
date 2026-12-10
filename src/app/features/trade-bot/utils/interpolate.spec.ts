import { describe, expect, it } from 'vitest';
import { interpolate } from './interpolate';

describe('interpolate', () => {
  it('thay {tên} bằng giá trị, số được đổi sang chuỗi', () => {
    expect(interpolate('Chạy {n} lệnh trên {coin}', { n: 3, coin: 'BTCUSDT' })).toBe('Chạy 3 lệnh trên BTCUSDT');
  });
  it('thiếu tham số thì giữ nguyên chỗ giữ chỗ; không có params vẫn chạy', () => {
    expect(interpolate('Xin chào {name}')).toBe('Xin chào {name}');
  });
});
