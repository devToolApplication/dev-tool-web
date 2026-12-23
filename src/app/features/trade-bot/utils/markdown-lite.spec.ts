import { describe, expect, it } from 'vitest';
import { parseInline, parseMarkdownLite } from './markdown-lite';

describe('markdown-lite', () => {
  it('đậm, nghiêng, code', () => {
    const nodes = parseInline('**a** *b* `c`');
    expect(nodes.map((n) => n.type)).toEqual(['strong', 'text', 'em', 'text', 'code']);
  });
  it('HTML thô giữ nguyên thành text', () => {
    const blocks = parseMarkdownLite('<img src=x onerror=alert(1)>');
    expect(blocks).toEqual([{ type: 'paragraph', children: [{ type: 'text', value: '<img src=x onerror=alert(1)>' }] }]);
  });
  it('link javascript: và link ngoài → text', () => {
    expect(parseInline('[x](javascript:alert(1))').every((n) => n.type === 'text')).toBe(true);
    expect(parseInline('[x](https://evil.com)').every((n) => n.type === 'text')).toBe(true);
    expect(parseInline('[x](//evil.com)').every((n) => n.type === 'text')).toBe(true);
  });
  it('link /trade-bot/ giữ', () => {
    expect(parseInline('[r](/trade-bot/runs/run_1)')).toEqual([{ type: 'link', value: 'r', href: '/trade-bot/runs/run_1' }]);
  });
  it('danh sách và khối code', () => {
    const blocks = parseMarkdownLite('- một\n- hai\n\n```\nx < y\n```');
    expect(blocks[0]).toMatchObject({ type: 'list' });
    expect(blocks[1]).toEqual({ type: 'codeBlock', value: 'x < y' });
  });
  it('chuỗi rỗng / null không lỗi', () => {
    expect(parseMarkdownLite('')).toEqual([]);
    expect(parseMarkdownLite(null as unknown as string)).toEqual([]);
  });
});

describe('markdown-lite: tiêu đề và bảng', () => {
  it('## và ### thành tiêu đề có cấp', () => {
    expect(parseMarkdownLite('## So sánh\n\n### Khác nhau')).toEqual([
      { type: 'heading', level: 2, children: [{ type: 'text', value: 'So sánh' }] },
      { type: 'heading', level: 3, children: [{ type: 'text', value: 'Khác nhau' }] },
    ]);
  });
  it('bảng có hàng phân cách thành header + rows', () => {
    const [table] = parseMarkdownLite('| Chỉ số | A |\n|---|---:|\n| cagrPct | **12** |');
    expect(table).toEqual({
      type: 'table',
      header: [[{ type: 'text', value: 'Chỉ số' }], [{ type: 'text', value: 'A' }]],
      rows: [[[{ type: 'text', value: 'cagrPct' }], [{ type: 'strong', value: '12' }]]],
    });
  });
  it('dòng có dấu | nhưng không có hàng phân cách vẫn là đoạn văn', () => {
    expect(parseMarkdownLite('a | b')[0].type).toBe('paragraph');
  });
});
