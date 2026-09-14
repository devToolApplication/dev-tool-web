import { describe, expect, it } from 'vitest';
import {
  datetimeLocalToUtcIso,
  normalizeDateToUtcIso,
  utcIsoToDatetimeLocal,
} from './candle-date-time';

describe('datetimeLocalToUtcIso', () => {
  it('preserves a datetime-local UTC wall time without applying the browser timezone', () => {
    expect(datetimeLocalToUtcIso('2026-01-31T23:59')).toBe('2026-01-31T23:59:00Z');
  });

  it('preserves seconds and fractional seconds when they are present', () => {
    expect(datetimeLocalToUtcIso('2026-01-31T23:59:12.4')).toBe('2026-01-31T23:59:12.4Z');
  });

  it('normalizes ISO string ending in Z to full RFC3339 UTC string', () => {
    expect(datetimeLocalToUtcIso('2026-01-31T23:59:00Z')).toBe('2026-01-31T23:59:00Z');
    expect(datetimeLocalToUtcIso('2026-01-31T23:59Z')).toBe('2026-01-31T23:59:00Z');
  });

  it('returns an empty value for an invalid datetime-local input', () => {
    expect(datetimeLocalToUtcIso('2026-01-31')).toBe('');
  });
});

describe('utcIsoToDatetimeLocal', () => {
  it('converts UTC ISO string to datetime-local string format YYYY-MM-DDTHH:mm', () => {
    expect(utcIsoToDatetimeLocal('2026-01-31T23:59:00Z')).toBe('2026-01-31T23:59');
    expect(utcIsoToDatetimeLocal('2026-01-01T00:00:00Z')).toBe('2026-01-01T00:00');
  });

  it('returns empty string for invalid ISO string', () => {
    expect(utcIsoToDatetimeLocal('invalid-date')).toBe('');
  });
  it('normalizes Date instances and strings to UTC ISO with Z', () => {
    const d = new Date(Date.UTC(2026, 0, 15, 10, 30, 0));
    expect(normalizeDateToUtcIso(d)).toBe('2026-01-15T10:30:00.000Z');
    expect(normalizeDateToUtcIso('2026-01-15T10:30')).toBe('2026-01-15T10:30:00Z');
    expect(normalizeDateToUtcIso(null)).toBe('');
    expect(normalizeDateToUtcIso(undefined)).toBe('');
    expect(normalizeDateToUtcIso(new Date('invalid'))).toBe('');
  });
});
