import { describe, expect, it } from 'vitest';
import { formatR } from '@shared/utils/number-format';
import { FormatRPipe } from './format-r.pipe';

describe('FormatRPipe', () => {
  const pipe = new FormatRPipe();

  it('khớp formatR cho số dương, âm và 0', () => {
    for (const v of [1.234, -0.5, 0]) expect(pipe.transform(v)).toBe(formatR(v));
  });

  it('null/undefined hiện cùng kết quả formatR', () => {
    expect(pipe.transform(null)).toBe(formatR(null));
    expect(pipe.transform(undefined)).toBe(formatR(undefined));
  });
});
