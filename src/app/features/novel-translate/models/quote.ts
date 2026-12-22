export interface TextPart {
  readonly text: string;
  readonly marked: boolean;
}

/** Cắt câu thành các phần, đánh dấu lần xuất hiện đầu của mỗi đoạn đã trích; đoạn không còn thì bỏ qua. */
export function markQuotes(text: string, quotes: readonly (string | null)[]): TextPart[] {
  const marked = new Array<boolean>(text.length).fill(false);
  for (const quote of quotes) {
    const at = quote ? text.indexOf(quote) : -1;
    if (at >= 0) marked.fill(true, at, at + quote!.length);
  }
  const parts: TextPart[] = [];
  for (let from = 0, to = 1; to <= text.length; to++) {
    if (to === text.length || marked[to] !== marked[from]) {
      parts.push({ text: text.slice(from, to), marked: marked[from] });
      from = to;
    }
  }
  return parts;
}
