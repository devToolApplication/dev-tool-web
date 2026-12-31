import { describe, expect, it } from 'vitest';
import { formatTaskDuration, toResultView } from './result-views';

describe('toResultView', () => {
  it('formats valid task durations without inventing a value for invalid times', () => {
    expect(formatTaskDuration('2026-12-30T10:00:00Z', '2026-12-30T10:01:02Z')).toBe('1m 02s');
    expect(formatTaskDuration('invalid', '2026-12-30T10:01:02Z')).toBeNull();
  });

  it('joins translate and fix results with source sentences by ID', () => {
    const prompt = `## Ví dụ\n${JSON.stringify({ segments: [{ id: 'sample', text: 'Not the source.' }] })}\n\n## Dữ liệu\n${JSON.stringify(
      {
        segments: [
          { id: 's1', text: 'Source one.' },
          { id: 's2', text: 'Source two.' },
        ],
      },
    )}`;
    const result = {
      segments: [
        { id: 's2', text: 'Target two.' },
        { id: 's1', text: 'Target one.' },
      ],
    };

    expect(toResultView('translate', result, prompt)).toEqual({
      type: 'translation',
      rows: [
        { id: 's2', source: 'Source two.', translated: 'Target two.' },
        { id: 's1', source: 'Source one.', translated: 'Target one.' },
      ],
    });
    expect(toResultView('fix', result, prompt)).toEqual({
      type: 'translation',
      rows: [
        { id: 's2', source: 'Source two.', translated: 'Target two.' },
        { id: 's1', source: 'Source one.', translated: 'Target one.' },
      ],
    });
  });

  it.each(['meaning', 'style', 'qa'])(
    'maps %s pass/fail and ordered severities with prompt translation',
    (block) => {
      const prompt = `## Ví dụ\n${JSON.stringify({ translation: [{ id: 'sample', text: 'Not the translation.' }] })}\n\n## Dữ liệu\n${JSON.stringify({ translation: [{ id: 's1', text: 'Translated sentence.' }] })}`;
      const result = {
        status: 'FAIL',
        issues: [
          { segmentId: 's1', severity: 'MINOR', note: 'Small issue.' },
          { segmentId: 's1', severity: 'BLOCKER', note: 'Blocking issue.' },
          { segmentId: 's1', severity: 'MAJOR', note: 'Major issue.' },
        ],
      };

      expect(toResultView(block, result, prompt)).toEqual({
        type: 'review',
        passed: false,
        issues: [
          {
            segmentId: 's1',
            severity: 'BLOCKER',
            note: 'Blocking issue.',
            source: null,
            translated: 'Translated sentence.',
          },
          {
            segmentId: 's1',
            severity: 'MAJOR',
            note: 'Major issue.',
            source: null,
            translated: 'Translated sentence.',
          },
          {
            segmentId: 's1',
            severity: 'MINOR',
            note: 'Small issue.',
            source: null,
            translated: 'Translated sentence.',
          },
        ],
      });
      expect(toResultView(block, { status: 'PASS', issues: [] }, prompt)).toEqual({
        type: 'review',
        passed: true,
        issues: [],
      });
    },
  );

  it('keeps a translation view when the prompt source cannot be parsed', () => {
    const prompt = `## Ví dụ\n${JSON.stringify({ segments: [{ id: 's1', text: 'Sample only.' }] })}`;
    expect(
      toResultView('translate', { segments: [{ id: 's1', text: 'Target.' }] }, prompt),
    ).toEqual({
      type: 'translation',
      rows: [{ id: 's1', source: null, translated: 'Target.' }],
    });
  });

  it('uses input segments before parsing inline prompt variables for translation sources', () => {
    const prompt = `## Dữ liệu\n${JSON.stringify({
      segments: [{ id: 's1', text: 'Source from prompt.' }],
    })}`;
    expect(
      toResultView(
        'translate',
        { segments: [{ id: 's1', text: 'New translation.' }] },
        prompt,
        { segments: [{ id: 's1', text: 'Source from input.' }] },
      ),
    ).toEqual({
      type: 'translation',
      rows: [{ id: 's1', source: 'Source from input.', translated: 'New translation.' }],
    });
  });

  it('uses input segments and translation before parsing inline prompt variables for reviews', () => {
    const prompt = `## Dữ liệu\n${JSON.stringify({
      segments: [{ id: 's1', text: 'Source from prompt.' }],
      translation: [{ id: 's1', text: 'Translation from prompt.' }],
    })}`;
    expect(
      toResultView(
        'meaning',
        {
          status: 'FAIL',
          issues: [{ segmentId: 's1', severity: 'MAJOR', note: 'Issue.' }],
        },
        prompt,
        {
          segments: [{ id: 's1', text: 'Source from input.' }],
          translation: [{ id: 's1', text: 'Current translation from input.' }],
        },
      ),
    ).toEqual({
      type: 'review',
      passed: false,
      issues: [
        {
          segmentId: 's1',
          severity: 'MAJOR',
          note: 'Issue.',
          source: 'Source from input.',
          translated: 'Current translation from input.',
        },
      ],
    });
  });

  it('falls back to prompt fields independently when input does not provide them', () => {
    const prompt = `## Dữ liệu\n${JSON.stringify({
      segments: [{ id: 's1', text: 'Source from prompt.' }],
      translation: [{ id: 's1', text: 'Translation from prompt.' }],
    })}`;

    expect(
      toResultView(
        'meaning',
        { status: 'FAIL', issues: [{ segmentId: 's1', severity: 'MAJOR', note: 'Issue.' }] },
        prompt,
        { segments: [{ id: 's1', text: 'Source from input.' }] },
      ),
    ).toEqual({
      type: 'review',
      passed: false,
      issues: [
        {
          segmentId: 's1',
          severity: 'MAJOR',
          note: 'Issue.',
          source: 'Source from input.',
          translated: 'Translation from prompt.',
        },
      ],
    });
  });

  it('returns null for malformed result shapes and unknown blocks', () => {
    expect(toResultView('translate', { segments: [{ id: 1, text: 'Bad ID.' }] }, '{}')).toBeNull();
    expect(toResultView('meaning', { status: 'MAYBE', issues: [] }, '{}')).toBeNull();
    expect(
      toResultView(
        'meaning',
        { status: 'FAIL', issues: [{ severity: 'CRITICAL', note: 'Bad.' }] },
        '{}',
      ),
    ).toBeNull();
    expect(toResultView('unknown', { value: 'ignored' }, '{}')).toBeNull();
  });
});
