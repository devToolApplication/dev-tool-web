import { describe, expect, it } from 'vitest';
import { languagePair, progressOf } from './novel-view';

describe('novel view', () => {
  it('names the languages', () => {
    expect(languagePair('zh-CN', 'vi')).toBe('Trung → Việt');
    expect(languagePair('fr', 'vi')).toBe('fr → Việt');
  });

  it('counts approved and QA passed as done', () => {
    expect(
      progressOf({ QA_PASSED: 2, APPROVED: 1, NEEDS_REVIEW: 1, TRANSLATING: 0, NOT_TRANSLATED: 6 }),
    ).toEqual({ done: 3, review: 1, running: 0, pending: 6, total: 10 });
  });
});
