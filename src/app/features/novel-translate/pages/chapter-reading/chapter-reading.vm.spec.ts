import type { ChapterReading } from '../../models/reading.model';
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
});
