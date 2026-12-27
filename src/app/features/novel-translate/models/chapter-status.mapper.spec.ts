import { describe, expect, it } from 'vitest';
import { toChapterStatusRow } from './chapter-status.mapper';

describe('toChapterStatusRow', () => {
  it('keeps the workflow step name, memory total, and NOT_CHECKED reason', () => {
    expect(
      toChapterStatusRow({
        chapterId: 'c1',
        reason: 'NOT_CHECKED',
        stepName: 'Review block',
        memoryTotal: 1,
      }),
    ).toMatchObject({
      reason: 'NOT_CHECKED',
      stepName: 'Review block',
      memoryTotal: 1,
    });
  });

  it('omits workflow fields when the service sends legacy chapter data', () => {
    const row = toChapterStatusRow({ chapterId: 'c1', step: 'QA' });

    expect(row).not.toHaveProperty('stepName');
    expect(row).not.toHaveProperty('memoryTotal');
  });
});
