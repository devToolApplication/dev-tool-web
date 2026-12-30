import { describe, expect, it } from 'vitest';
import { formatDate, formatDateTime, formatDateTimeSeconds, formatTime } from './date-time';

describe('date-time formatting', () => {
  const value = new Date(2026, 11, 25, 17, 5, 9);

  it('formats Date values with and without seconds', () => {
    expect(formatDateTime(value)).toBe('25/12/2026 17:05');
    expect(formatDateTimeSeconds(value)).toBe('25/12/2026 17:05:09');
    expect(formatDate(value)).toBe('25/12/2026');
  });

  it('formats an equivalent ISO string identically', () => {
    expect(formatDateTime(value.toISOString())).toBe(formatDateTime(value));
    expect(formatDateTimeSeconds(value.toISOString())).toBe(formatDateTimeSeconds(value));
    expect(formatDate(value.toISOString())).toBe(formatDate(value));
  });

  it('returns a dash for missing or invalid values', () => {
    for (const invalid of [null, undefined, '', 'abc', new Date('abc')] as const) {
      expect(formatDateTime(invalid)).toBe('—');
      expect(formatDateTimeSeconds(invalid)).toBe('—');
      expect(formatDate(invalid)).toBe('—');
    }
  });

  it('formats time for notification rows', () => {
    expect(formatTime(value)).toBe('17:05');
    expect(formatTime(null)).toBe('—');
  });
});
