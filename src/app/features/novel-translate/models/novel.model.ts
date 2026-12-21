export interface NovelRow {
  readonly id: string;
  readonly title: string;
  readonly sourceLanguage: string;
  readonly targetLanguage: string;
  readonly genre: string;
  readonly chapterCount: number;
  readonly rightsStatus: string;
  readonly sourceBookPath?: string;
}

export interface NovelInput {
  readonly title: string;
  readonly sourceLanguage: string;
  readonly targetLanguage: string;
  readonly genre: string;
}

export interface ChapterRow {
  readonly novelId: string;
  readonly chapterId: string;
  readonly title: string;
  readonly segmentCount: number;
}

export interface ChapterSegmentInput {
  readonly id: string;
  readonly text: string;
}

export interface ChapterInput {
  readonly title: string;
  readonly rawText?: string;
  readonly segments?: readonly ChapterSegmentInput[];
}
