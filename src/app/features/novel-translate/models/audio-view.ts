import type { AudioStatus, ChapterAudio } from './audio.model';

export const isWaiting = (status: AudioStatus): boolean => status === 'QUEUED' || status === 'CASTING';

/** Trong các chương đang chọn: chương nào chuyển được, chương nào còn huỷ được. */
export function audioSelection(
  rows: readonly { readonly chapterId: string; readonly hasTranslation: boolean }[],
  audio: ReadonlyMap<string, ChapterAudio>,
): { convert: string[]; cancel: string[] } {
  const waiting = (chapterId: string) => {
    const status = audio.get(chapterId)?.status;
    return !!status && isWaiting(status);
  };
  return {
    convert: rows.filter((r) => r.hasTranslation && !waiting(r.chapterId)).map((r) => r.chapterId),
    cancel: rows.filter((r) => waiting(r.chapterId)).map((r) => r.chapterId),
  };
}
