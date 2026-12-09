import { describe, expect, it } from 'vitest';
import { toReview } from '../../../../models/review/review.mapper';
import { countChanges, flattenItems, toReviewSectionsVm, versionOptionLabel } from './review-tab.vm';

const item = (id: string, change: string, previousText: string | null = null) => ({ id, text: id, evidence: [], change, previousText });
const review = (version: number, sections: Record<string, unknown[]>, extra: Record<string, unknown> = {}) =>
  toReview({ id: `rev_${version}`, version, createdAt: new Date(Date.now() - 3_600_000).toISOString(), summary: 's', sections, triggeredByThreadIds: [], ...extra });

describe('review tab vm', () => {
  const r = review(2, {
    strengths: [item('s1', 'UNCHANGED')],
    weaknesses: [item('w1', 'EDITED', 'cũ'), item('w2', 'UNCHANGED')],
    lossCauses: [item('l1', 'UNCHANGED'), item('l2', 'NEW')],
    suggestions: [item('g1', 'UNCHANGED')],
  });

  it('đếm 1 mới / 1 sửa / 4 giữ nguyên', () => {
    expect(countChanges(r)).toEqual({ added: 1, edited: 1, unchanged: 4 });
  });
  it('4 mục theo thứ tự cố định; ý EDITED giữ previousText', () => {
    const vm = toReviewSectionsVm(r);
    expect(vm.map((s) => s.key)).toEqual(['strengths', 'weaknesses', 'lossCauses', 'suggestions']);
    expect(vm[1].items[0].previousText).toBe('cũ');
  });
  it('flattenItems theo thứ tự hiển thị; null → rỗng', () => {
    expect(flattenItems(r).map((i) => i.id)).toEqual(['s1', 'w1', 'w2', 'l1', 'l2', 'g1']);
    expect(flattenItems(null)).toEqual([]);
  });
  it('nhãn phiên bản: có vế "so với" khi có bản trước', () => {
    const texts = { version: 'Bản', versus: 'so với' };
    const v1 = review(1, {});
    expect(versionOptionLabel(r, v1, texts)).toContain('so với bản 1');
    expect(versionOptionLabel(v1, null, texts)).not.toContain('so với');
  });
  it('thiếu mục trong dữ liệu → mục rỗng, không lỗi', () => {
    expect(toReviewSectionsVm(review(1, {})).every((s) => s.items.length === 0)).toBe(true);
  });
});
