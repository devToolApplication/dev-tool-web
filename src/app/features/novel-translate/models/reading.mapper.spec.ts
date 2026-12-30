import { describe, expect, it } from 'vitest';
import { toChapterReading } from './reading.mapper';

describe('toChapterReading', () => {
  it('keeps workflow step and localized memory block names', () => {
    expect(
      toChapterReading({
        stepName: 'Review block',
        memory: [{ step: 'CONTEXT', status: 'DONE', name: { vi: 'Bối cảnh', en: 'Context' } }],
      }),
    ).toMatchObject({
      stepName: 'Review block',
      memory: [{ step: 'CONTEXT', status: 'DONE', name: { vi: 'Bối cảnh', en: 'Context' } }],
    });
  });

  it('keeps legacy memory steps without names and omits the workflow step name', () => {
    const reading = toChapterReading({ memory: [{ step: 'CONTEXT', status: 'DONE' }] });

    expect(reading).not.toHaveProperty('stepName');
    expect(reading.memory).toEqual([{ step: 'CONTEXT', status: 'DONE' }]);
  });

  it('maps the terms and summary step status', () => {
    expect(toChapterReading({ memory: [{ step: 'TERMS', status: 'FAILED' }] }).memory).toEqual([
      { step: 'TERMS', status: 'FAILED' },
    ]);
  });
});
