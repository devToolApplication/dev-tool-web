import { describe, expect, it } from 'vitest';
import { toNovelRow } from './novel.mapper';

describe('toNovelRow', () => {
  it('reads the chapter counts per state', () => {
    const row = toNovelRow({ id: 'n', statusCounts: { QA_PASSED: 2, NEEDS_REVIEW: 1 } });
    expect(row.statusCounts).toEqual({ NOT_TRANSLATED: 0, TRANSLATING: 0, NEEDS_REVIEW: 1, QA_PASSED: 2, APPROVED: 0 });
  });

  it('counts nothing when the service sends no counts', () => {
    expect(toNovelRow({ id: 'n' }).statusCounts).toEqual({ NOT_TRANSLATED: 0, TRANSLATING: 0, NEEDS_REVIEW: 0, QA_PASSED: 0, APPROVED: 0 });
  });
});
