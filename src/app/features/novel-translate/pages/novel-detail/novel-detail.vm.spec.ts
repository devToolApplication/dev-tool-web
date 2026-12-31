import { formatWaitingTime, toChapterFilters, toDetailTab, toDetailTabs } from './novel-detail.vm';

describe('novel-detail.vm', () => {
  it('gắn số chương vào từng bộ lọc, chưa có số thì để trống', () => {
    const progress = { total: 9, review: 1, running: 2, done: 3, pending: 3 };
    expect(toChapterFilters(progress as never).map((f) => f.count)).toEqual([9, 1, 2, 3, 3]);
    expect(toChapterFilters(null)[0]).toMatchObject({ value: '', count: undefined });
  });

  it('chỉ hiện các tab ngữ cảnh khi được đọc', () => {
    expect(toDetailTabs(false).map((tab) => tab.value)).toEqual(['chapters']);
    expect(toDetailTabs(true).map((tab) => tab.value)).toEqual([
      'chapters',
      'proposals',
      'terms',
      'style',
      'publish',
    ]);
  });

  it('maps old tab queries to grouped tabs without bypassing read permission', () => {
    expect(toDetailTab('address', true)).toBe('style');
    expect(toDetailTab('rules', true)).toBe('style');
    expect(toDetailTab('genres', true)).toBe('publish');
    expect(toDetailTab('audio', true)).toBe('publish');
    expect(toDetailTab('unknown', true)).toBe('chapters');
    expect(toDetailTab('rules', false)).toBe('chapters');
  });

  it('formats a valid wait time in the browser timezone and omits invalid times', () => {
    const date = new Date('2030-01-02T14:30:00.000Z');
    const expected = `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;

    expect(formatWaitingTime('2030-01-02T14:30:00.000Z', date)).toBe(expected);
    expect(formatWaitingTime(null)).toBeNull();
    expect(formatWaitingTime('not-a-date')).toBeNull();
  });

  it('thêm ngày khi giờ thử lại không phải hôm nay', () => {
    const now = new Date(2030, 0, 2, 9, 0);

    expect(formatWaitingTime(new Date(2030, 0, 2, 14, 5).toISOString(), now)).toBe('14:05');
    expect(formatWaitingTime(new Date(2030, 0, 8, 14, 5).toISOString(), now)).toBe('14:05 08/01');
  });
});
