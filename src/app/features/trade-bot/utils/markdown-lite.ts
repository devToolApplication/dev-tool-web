/** Markdown rút gọn an toàn (SEC-003): không bao giờ sinh HTML; link chỉ giữ khi trỏ `/trade-bot/`. */
export type MdInline =
  | { readonly type: 'text'; readonly value: string }
  | { readonly type: 'strong'; readonly value: string }
  | { readonly type: 'em'; readonly value: string }
  | { readonly type: 'code'; readonly value: string }
  | { readonly type: 'link'; readonly value: string; readonly href: string };

export type MdBlock =
  | { readonly type: 'paragraph'; readonly children: readonly MdInline[] }
  | { readonly type: 'list'; readonly items: readonly (readonly MdInline[])[] }
  | { readonly type: 'codeBlock'; readonly value: string };

const SAFE_LINK = /^\/trade-bot\/[A-Za-z0-9_\-./?=&%#]*$/;
const INLINE = /(`[^`]+`)|(\*\*[^*]+\*\*)|(\*[^*\s][^*]*\*)|(\[[^\]]+\]\([^)\s]+\))/g;

export function parseInline(src: string): MdInline[] {
  const out: MdInline[] = [];
  let last = 0;
  const push = (value: string): void => {
    if (!value) return;
    const prev = out[out.length - 1];
    if (prev?.type === 'text') out[out.length - 1] = { type: 'text', value: prev.value + value };
    else out.push({ type: 'text', value });
  };
  for (const m of src.matchAll(INLINE)) {
    push(src.slice(last, m.index));
    last = (m.index ?? 0) + m[0].length;
    if (m[1]) out.push({ type: 'code', value: m[1].slice(1, -1) });
    else if (m[2]) out.push({ type: 'strong', value: m[2].slice(2, -2) });
    else if (m[3]) out.push({ type: 'em', value: m[3].slice(1, -1) });
    else {
      const link = /^\[([^\]]+)\]\(([^)\s]+)\)$/.exec(m[4]);
      if (link && SAFE_LINK.test(link[2])) out.push({ type: 'link', value: link[1], href: link[2] });
      else push(m[0]);
    }
  }
  push(src.slice(last));
  return out;
}

export function parseMarkdownLite(src: string): MdBlock[] {
  const blocks: MdBlock[] = [];
  const lines = (src ?? '').replace(/\r\n?/g, '\n').split('\n');
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (line.trim().startsWith('```')) {
      const body: string[] = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith('```')) body.push(lines[i++]);
      i++;
      blocks.push({ type: 'codeBlock', value: body.join('\n') });
    } else if (/^\s*[-*]\s+/.test(line)) {
      const items: MdInline[][] = [];
      while (i < lines.length && /^\s*[-*]\s+/.test(lines[i])) items.push(parseInline(lines[i++].replace(/^\s*[-*]\s+/, '')));
      blocks.push({ type: 'list', items });
    } else if (!line.trim()) {
      i++;
    } else {
      const para: string[] = [];
      while (i < lines.length && lines[i].trim() && !lines[i].trim().startsWith('```') && !/^\s*[-*]\s+/.test(lines[i])) para.push(lines[i++]);
      blocks.push({ type: 'paragraph', children: parseInline(para.join(' ')) });
    }
  }
  return blocks;
}
