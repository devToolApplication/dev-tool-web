import { describe, expect, it } from 'vitest';
import { toChapterStatusRow } from './chapter-status.mapper';

describe('toChapterStatusRow', () => {
  it('keeps the workflow step name and NOT_CHECKED reason without memory progress', () => {
    expect(
      toChapterStatusRow({
        chapterId: 'c1',
        reason: 'NOT_CHECKED',
        stepName: 'Review block',
      }),
    ).toMatchObject({
      reason: 'NOT_CHECKED',
      stepName: 'Review block',
    });
    expect(toChapterStatusRow({ memoryDone: 1, memoryTotal: 1 })).not.toHaveProperty('memoryTotal');
  });

  it('maps the wait block shown in chapter status rows', () => {
    expect(
      toChapterStatusRow({
        chapterId: 'c1',
        waiting: {
          stepName: 'Chấm',
          reason: 'MODEL_UNAVAILABLE',
          until: '2030-01-02T14:30:00.000Z',
        },
      }).waiting,
    ).toEqual({
      stepName: 'Chấm',
      reason: 'MODEL_UNAVAILABLE',
      until: '2030-01-02T14:30:00.000Z',
    });
  });

  it('keeps a wait with no announced retry time', () => {
    expect(
      toChapterStatusRow({
        chapterId: 'c1',
        waiting: { stepName: 'Dịch', reason: 'AI_RETRY', until: null },
      }).waiting,
    ).toEqual({ stepName: 'Dịch', reason: 'AI_RETRY', until: null });
  });

  it('omits workflow fields when the service sends legacy chapter data', () => {
    const row = toChapterStatusRow({ chapterId: 'c1', step: 'QA' });

    expect(row).not.toHaveProperty('stepName');
    expect(row).not.toHaveProperty('memoryTotal');
  });
});
