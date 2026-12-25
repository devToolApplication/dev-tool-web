import type { SourceBookDetail, SourceBookRow } from './source-book.model';

type Dto = Record<string, unknown>;
const dto = (v: unknown): Dto =>
  typeof v === 'object' && v !== null && !Array.isArray(v) ? (v as Dto) : {};
const str = (v: unknown, fallback = ''): string => (typeof v === 'string' ? v : fallback);

export function toSourceBookRow(raw: unknown): SourceBookRow {
  const d = dto(raw);
  const status = d['status'] === 'completed' ? 'completed' : 'ongoing';
  return {
    originalTitle: str(d['originalTitle']),
    translatedTitle: str(d['translatedTitle']),
    author: str(d['author']),
    bookPath: str(d['bookPath']),
    latestChapterTitle: str(d['latestChapterTitle']),
    wordCount: str(d['wordCount']),
    updatedAt: str(d['updatedAt']),
    status,
    coverUrl: str(d['coverUrl']) || undefined,
  };
}

export function toSourceBookDetail(raw: unknown): SourceBookDetail {
  const d = dto(raw);
  return { category: str(d['category']), intro: str(d['intro']) };
}

export function toSourceBookDetailLine(
  raw: unknown,
): { bookPath: string; detail: SourceBookDetail | null } | null {
  const line = dto(raw);
  const bookPath = str(line['bookPath']);
  if (!bookPath) return null;
  return {
    bookPath,
    detail: line['error'] === true ? null : toSourceBookDetail(line['detail']),
  };
}
