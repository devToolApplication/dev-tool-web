export type ReviewKeyAction = 'next' | 'prev' | 'comment' | 'clear';

const TYPING = 'input, textarea, select, [contenteditable], [contenteditable="true"], .cm-editor';

function isTyping(target: EventTarget | null): boolean {
  return target instanceof Element && target.closest(TYPING) !== null;
}

/** J/K chọn ý, C comment, Esc bỏ chọn. Bỏ qua khi đang gõ hoặc có Ctrl/Meta/Alt. */
export function reviewKeyAction(event: Pick<KeyboardEvent, 'key' | 'ctrlKey' | 'metaKey' | 'altKey' | 'target'>): ReviewKeyAction | null {
  if (event.ctrlKey || event.metaKey || event.altKey || isTyping(event.target)) return null;
  switch (event.key) {
    case 'j':
    case 'J':
      return 'next';
    case 'k':
    case 'K':
      return 'prev';
    case 'c':
    case 'C':
      return 'comment';
    case 'Escape':
      return 'clear';
    default:
      return null;
  }
}
