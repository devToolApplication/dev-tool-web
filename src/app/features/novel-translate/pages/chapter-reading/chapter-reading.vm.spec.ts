import type { ChapterReading } from '../../models/reading.model';
import type { ReviewNote } from '../../models/reading.model';
import * as chapterReadingVm from './chapter-reading.vm';
import {
  issueCount,
  markedSegments,
  orphanNotes,
  shortTitle,
  visibleIssues,
} from './chapter-reading.vm';

const reading = {
  segments: [
    { id: 'a', source: 'a', translated: 'một', issues: [] },
    { id: 'b', source: 'b', translated: 'hai', issues: [{ severity: 'MINOR', note: 'x' }] },
  ],
  otherIssues: [],
  notes: [{ segmentId: 'gone' }],
} as unknown as ChapterReading;

describe('chapter-reading.vm', () => {
  it('đánh số các câu có lỗi và câu đang chọn', () => {
    expect(markedSegments(reading, null).map((e) => [e.segment.id, e.mark])).toEqual([['b', 1]]);
    expect(markedSegments(reading, 'a').map((e) => [e.segment.id, e.mark])).toEqual([
      ['a', 1],
      ['b', 2],
    ]);
  });

  it('giữ ghi chú mồ côi, đếm lỗi, lọc mức độ, rút gọn tên', () => {
    expect(orphanNotes(reading)).toHaveLength(1);
    expect(issueCount(reading)).toBe(2);
    expect(visibleIssues(reading.segments[1].issues, 'SERIOUS')).toHaveLength(0);
    expect(shortTitle('Chương 1: Tên')).toBe('Chương 1');
  });

  it('does not mark or count sentences with only followed notes', () => {
    const finishedOnly = {
      ...reading,
      segments: [{ id: 'done', source: 'a', translated: 'một', issues: [] }],
      notes: [
        { id: 'n1', segmentId: 'done', text: 'đã làm', followed: true },
        { id: 'n2', segmentId: 'done', text: 'cũng đã làm', followed: true },
      ],
    } as unknown as ChapterReading;

    expect(markedSegments(finishedOnly, null)).toEqual([]);
    expect(markedSegments(finishedOnly, 'done').map((entry) => entry.segment.id)).toEqual(['done']);
    expect(issueCount(finishedOnly)).toBe(0);
  });

  it('does not count followed notes as issues', () => {
    const finishedOnly = {
      ...reading,
      segments: [],
      otherIssues: [],
      notes: [{ id: 'n1', segmentId: 'gone', text: 'đã làm', followed: true }],
    } as unknown as ChapterReading;

    expect(issueCount(finishedOnly)).toBe(0);
  });

  it('treats notes as open unless followed is true', () => {
    const candidate = Reflect.get(chapterReadingVm, 'isOpenNote') as unknown;
    expect(candidate).toBeTypeOf('function');
    if (typeof candidate !== 'function') return;
    const isOpenNote = candidate as (note: ReviewNote) => boolean;

    const note = { id: 'n1', segmentId: 's1', text: 'note' } as ReviewNote;
    expect(isOpenNote({ ...note, followed: true })).toBe(false);
    expect(isOpenNote({ ...note, followed: false })).toBe(true);
    expect(isOpenNote(note)).toBe(true);
  });
});
