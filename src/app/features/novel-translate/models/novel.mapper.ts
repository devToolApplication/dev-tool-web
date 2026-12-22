import { CHAPTER_STATES } from './novel.model';
import type { ChapterInput, ChapterRow, NovelInput, NovelRow, StateCounts } from './novel.model';

type Dto = Record<string, unknown>;
const dto = (v: unknown): Dto =>
  typeof v === 'object' && v !== null && !Array.isArray(v) ? (v as Dto) : {};
const str = (v: unknown, fallback = ''): string => (typeof v === 'string' ? v : fallback);
const num = (v: unknown, fallback: number): number =>
  typeof v === 'number' && Number.isFinite(v) ? v : fallback;

export function toStateCounts(raw: unknown): StateCounts {
  const d = dto(raw);
  return Object.fromEntries(
    CHAPTER_STATES.map((state) => [state, num(d[state], 0)]),
  ) as StateCounts;
}

/** Chuyển `Novel` của BE sang dòng hiển thị; `rights.status` phẳng hoá thành `rightsStatus`. */
export function toNovelRow(raw: unknown): NovelRow {
  const d = dto(raw);
  const rights = dto(d['rights']);
  const source = dto(d['source']);
  const sourceBookPath =
    typeof source['bookPath'] === 'string' ? (source['bookPath'] as string) : undefined;
  return {
    id: str(d['id']),
    title: str(d['title']),
    sourceLanguage: str(d['sourceLanguage']),
    targetLanguage: str(d['targetLanguage']),
    genre: str(d['genre']),
    chapterCount: num(d['chapterCount'], 0),
    statusCounts: toStateCounts(d['statusCounts']),
    rightsStatus: str(rights['status'], 'UNKNOWN'),
    sourceBookPath,
    genreIds: Array.isArray(d['genreIds'])
      ? d['genreIds'].filter((id): id is string => typeof id === 'string')
      : [],
    coverUrl: str(d['coverUrl']) || undefined,
    author: str(dto(source['info'])['author']) || undefined,
    category: str(dto(source['info'])['category']) || undefined,
  };
}

export function toNovelBody(input: NovelInput): Record<string, unknown> {
  return {
    title: input.title,
    sourceLanguage: input.sourceLanguage,
    targetLanguage: input.targetLanguage,
    genre: input.genre,
  };
}

export function toChapterRow(raw: unknown, novelId: string): ChapterRow {
  const d = dto(raw);
  const segments = Array.isArray(d['segments']) ? d['segments'] : [];
  return {
    novelId: str(d['novelId'], novelId),
    chapterId: str(d['chapterId']),
    title: str(d['title']),
    segmentCount: num(d['segmentCount'], segments.length),
  };
}

export function toChapterBody(input: ChapterInput): Record<string, unknown> {
  const body: Record<string, unknown> = { title: input.title };
  if (input.rawText !== undefined) {
    body['rawText'] = input.rawText;
  }
  if (input.segments !== undefined) {
    body['segments'] = input.segments;
  }
  return body;
}
