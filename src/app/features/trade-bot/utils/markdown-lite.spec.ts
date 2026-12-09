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
