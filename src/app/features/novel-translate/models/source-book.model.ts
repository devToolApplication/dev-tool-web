export interface SourceBookRow {
  readonly originalTitle: string;
  readonly translatedTitle: string;
  readonly author: string;
  readonly bookPath: string;
  readonly latestChapterTitle: string;
  readonly wordCount: string;
  readonly updatedAt: string;
  readonly status: 'ongoing' | 'completed';
}
