import { describe, expect, it } from 'vitest';
import type { ChapterAudio } from './audio.model';
import { audioSelection } from './audio-view';

describe('audioSelection', () => {
  it('chỉ chuyển chương đã dịch và chưa chờ; chỉ huỷ chương đang chờ', () => {
    const rows = [
      { chapterId: 'moi', hasTranslation: true },
      { chapterId: 'cho', hasTranslation: true },
      { chapterId: 'cast', hasTranslation: true },
      { chapterId: 'xong', hasTranslation: true },
      { chapterId: 'chua-dich', hasTranslation: false },
    ];
    const audio = new Map<string, ChapterAudio>(
      (['cho:QUEUED', 'cast:CASTING', 'xong:DONE'] as const).map((pair) => {
        const [chapterId, status] = pair.split(':') as [string, ChapterAudio['status']];
        return [chapterId, { chapterId, status, stale: false }];
      }),
    );
    expect(audioSelection(rows, audio)).toEqual({ convert: ['moi', 'xong'], cancel: ['cho', 'cast'] });
  });
});
