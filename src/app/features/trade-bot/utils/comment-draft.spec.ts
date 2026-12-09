import { describe, expect, it } from 'vitest';
import { clearDraft, draftKey, loadDraft, saveDraft } from './comment-draft';

const memory = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k), m };
};
const broken = {
  getItem: () => { throw new Error('denied'); },
  setItem: () => { throw new Error('quota'); },
  removeItem: () => { throw new Error('denied'); },
};

describe('comment-draft', () => {
  it('khoá theo run và chỗ gắn', () => expect(draftKey('r1', 'REVIEW_ITEM:w1')).toBe('tb.draft.r1.REVIEW_ITEM:w1'));
  it('lưu rồi đọc lại đúng; xoá thì mất', () => {
    const s = memory();
    expect(saveDraft(s, 'r1', 'a', 'nháp')).toBe(true);
    expect(loadDraft(s, 'r1', 'a')).toBe('nháp');
    expect(loadDraft(s, 'r1', 'b')).toBeNull();
    clearDraft(s, 'r1', 'a');
    expect(loadDraft(s, 'r1', 'a')).toBeNull();
  });
  it('lưu chuỗi rỗng/chỉ khoảng trắng → xoá nháp', () => {
    const s = memory();
    saveDraft(s, 'r1', 'a', 'x');
    saveDraft(s, 'r1', 'a', '   ');
    expect(loadDraft(s, 'r1', 'a')).toBeNull();
  });
  it('Storage ném lỗi → trả null/false, không ném', () => {
    expect(loadDraft(broken, 'r', 'a')).toBeNull();
    expect(saveDraft(broken, 'r', 'a', 'x')).toBe(false);
    expect(() => clearDraft(broken, 'r', 'a')).not.toThrow();
  });
});
