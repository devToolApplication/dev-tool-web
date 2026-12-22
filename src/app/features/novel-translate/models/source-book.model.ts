export interface SourceBookRow {
  readonly originalTitle: string;
  readonly translatedTitle: string;
  readonly author: string;
  readonly bookPath: string;
  readonly latestChapterTitle: string;
  readonly wordCount: string;
  readonly updatedAt: string;
  readonly status: 'ongoing' | 'completed';
  readonly coverUrl?: string;
}

/** Thông tin lấy từ trang riêng của truyện. */
export interface SourceBookDetail {
  readonly category: string;
  readonly intro: string;
}
