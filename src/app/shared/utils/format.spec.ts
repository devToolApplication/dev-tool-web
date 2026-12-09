import { describe, expect, it } from 'vitest';
import { formatDate, formatDateTime, formatDuration, formatRelativeTime } from './date-time';
import { formatNumber, formatPercent, formatR, formatSigned } from './number-format';

describe('number-format', () => {
  it('formatSigned dùng dấu trừ U+2212', () => {
    expect(formatSigned(-0.31, 2, 'R')).toBe('−0.31R');
    expect(formatSigned(1.4, 2, 'R')).toBe('+1.40R');
    expect(formatSigned(0, 2)).toBe('0.00');
    expect(formatR(-1)).toBe('−1.00R');
  });
  it('null và NaN thành dấu gạch', () => {
    expect(formatPercent(null)).toBe('—');
    expect(formatNumber(Number.NaN)).toBe('—');
    expect(formatSigned(undefined)).toBe('—');
  });
  it('formatPercent và formatNumber', () => {
    expect(formatPercent(18.24)).toBe('18.2%');
    expect(formatNumber(1234.5, 1)).toBe('1,234.5');
  });
});

describe('date-time', () => {
  const now = new Date('2026-12-09T12:00:00Z');
  it('formatRelativeTime vi', () => {
    expect(formatRelativeTime('2026-12-09T10:00:00Z', now, 'vi')).toBe('2 giờ trước');
    expect(formatRelativeTime('2026-12-08T10:00:00Z', now, 'vi')).toBe('hôm qua');
    expect(formatRelativeTime('2026-12-09T11:55:00Z', now, 'vi')).toBe('5 phút trước');
    expect(formatRelativeTime('2026-12-05T12:00:00Z', now, 'vi')).toBe('4 ngày trước');
    expect(formatRelativeTime('2026-11-29T10:00:00Z', now, 'vi')).toBe('29/11');
    expect(formatRelativeTime('bad', now)).toBe('—');
  });
  it('formatRelativeTime en', () => {
    expect(formatRelativeTime('2026-12-09T10:00:00Z', now, 'en')).toBe('2 h ago');
  });
  it('formatDateTime theo UTC', () => {
    expect(formatDateTime('2026-12-09T10:05:00Z', 'utc')).toBe('09/12/2026 10:05');
    expect(formatDate('2026-12-09T10:05:00Z', 'utc')).toBe('09/12/2026');
    expect(formatDateTime(null)).toBe('—');
  });
  it('formatDuration', () => {
    expect(formatDuration(102000)).toBe('1:42');
    expect(formatDuration(2 * 3600000 + 5 * 60000)).toBe('2 giờ 05');
    expect(formatDuration(-1)).toBe('—');
  });
});
