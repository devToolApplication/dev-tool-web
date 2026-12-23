import { toChapterFilters, toDetailTabs } from './novel-detail.vm';

describe('novel-detail.vm', () => {
  it('gắn số chương vào từng bộ lọc, chưa có số thì để trống', () => {
    const progress = { total: 9, review: 1, running: 2, done: 3, pending: 3 };
    expect(toChapterFilters(progress as never).map((f) => f.count)).toEqual([9, 1, 2, 3, 3]);
    expect(toChapterFilters(null)[0]).toMatchObject({ value: '', count: undefined });
  });

  it('chỉ hiện các tab ngữ cảnh khi được đọc', () => {
    expect(toDetailTabs(false)).toHaveLength(1);
    expect(toDetailTabs(true).map((t) => t.value)).toContain('rules');
  });
});
