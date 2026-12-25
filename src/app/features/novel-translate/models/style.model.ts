export type StyleAuthor = 'AI' | 'PERSON';

export interface StyleChange {
  readonly id: string;
  readonly fromChapter: number;
  readonly content: string;
  readonly by: StyleAuthor;
}

export interface StyleItem {
  readonly id: string;
  readonly name: string;
  readonly changes: readonly StyleChange[];
}

export interface StyleItemDraft {
  readonly name: string;
  readonly content: string;
}

export interface StyleChangeDraft {
  readonly fromChapter: number;
  readonly content: string;
}

export const MAX_STYLE_ITEMS = 15;
export const MAX_STYLE_NAME = 80;
export const MAX_STYLE_CONTENT = 2000;

export function styleChangeHistory(changes: readonly StyleChange[]): StyleChange[] {
  return [...changes].sort((left, right) => right.fromChapter - left.fromChapter);
}

export function validStyleItems(items: readonly StyleItemDraft[]): boolean {
  if (items.length > MAX_STYLE_ITEMS) return false;
  const names = new Set<string>();
  for (const item of items) {
    const name = item.name.normalize('NFC').trim().replace(/\s+/g, ' ').toLowerCase();
    if (!name || item.name.length > MAX_STYLE_NAME || item.content.length > MAX_STYLE_CONTENT || names.has(name)) {
      return false;
    }
    names.add(name);
  }
  return true;
}
