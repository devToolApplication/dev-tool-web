import { describe, expect, it } from 'vitest';
import { reviewKeyAction } from './review-keyboard';

const ev = (key: string, target: EventTarget | null = document.body, mods: Partial<KeyboardEvent> = {}) =>
  ({ key, target, ctrlKey: false, metaKey: false, altKey: false, ...mods }) as KeyboardEvent;

describe('reviewKeyAction', () => {
  it('j/k/c/Escape trên body', () => {
    expect(reviewKeyAction(ev('j'))).toBe('next');
    expect(reviewKeyAction(ev('K'))).toBe('prev');
    expect(reviewKeyAction(ev('c'))).toBe('comment');
    expect(reviewKeyAction(ev('Escape'))).toBe('clear');
  });
  it('đang gõ trong textarea / input / select / contenteditable → null', () => {
    for (const tag of ['textarea', 'input', 'select']) {
      expect(reviewKeyAction(ev('j', document.createElement(tag)))).toBeNull();
    }
    const div = document.createElement('div');
    div.setAttribute('contenteditable', 'true');
    const inner = document.createElement('span');
    div.appendChild(inner);
    expect(reviewKeyAction(ev('j', inner))).toBeNull();
  });
  it('có Ctrl/Meta/Alt → null (Ctrl+K là palette)', () => {
    expect(reviewKeyAction(ev('k', document.body, { ctrlKey: true }))).toBeNull();
    expect(reviewKeyAction(ev('k', document.body, { metaKey: true }))).toBeNull();
    expect(reviewKeyAction(ev('j', document.body, { altKey: true }))).toBeNull();
  });
  it('phím khác → null; target null vẫn xử lý', () => {
    expect(reviewKeyAction(ev('x'))).toBeNull();
    expect(reviewKeyAction(ev('j', null))).toBe('next');
  });
});
