import { describe, expect, it } from 'vitest';
import { criteriaText } from './experiment-detail.vm';

describe('criteriaText', () => {
  it('viết ngưỡng quen thuộc thành câu, giữ khoá lạ', () => {
    expect(criteriaText({ minCagrPct: 12, maxDrawdownPct: 25, foo: 1 }, (k) => k.split('.').at(-1) as string)).toBe('minCagrPct ≥ 12% · maxDrawdownPct ≤ 25% · foo: 1');
  });
});
