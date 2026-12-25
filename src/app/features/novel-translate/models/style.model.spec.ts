import { describe, expect, it } from 'vitest';
import { styleChangeHistory, validStyleItems } from './style.model';

describe('style model', () => {
  it('orders changes newest first without mutating the item history', () => {
    const changes = [
      { id: 'old', fromChapter: 1, content: 'old', by: 'AI' as const },
      { id: 'new', fromChapter: 500, content: 'new', by: 'PERSON' as const },
    ];

    expect(styleChangeHistory(changes).map((change) => change.id)).toEqual(['new', 'old']);
    expect(changes.map((change) => change.id)).toEqual(['old', 'new']);
  });

  it('validates free-form item limits and normalized duplicate names', () => {
    expect(validStyleItems([{ name: 'Giọng  văn', content: '' }, { name: 'giọng văn', content: '' }])).toBe(false);
    expect(validStyleItems([{ name: 'x'.repeat(81), content: '' }])).toBe(false);
    expect(validStyleItems([{ name: 'Giọng văn', content: 'x'.repeat(2001) }])).toBe(false);
    expect(validStyleItems(Array.from({ length: 16 }, (_, index) => ({ name: `Mục ${index}`, content: '' })))).toBe(false);
    expect(validStyleItems([{ name: ' Giọng  văn ', content: '' }])).toBe(true);
  });
});
