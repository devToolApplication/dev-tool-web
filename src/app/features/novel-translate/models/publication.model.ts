export type StoryStatus = 'ONGOING' | 'COMPLETED';
/** Vì sao việc đăng dừng trước chương này. */
export type StopReason = 'NOT_APPROVED' | 'MISSING' | 'EMPTY';

/** Thông tin truyện hiện trên web đọc. */
export interface PublicationInfo {
  readonly title: string;
  readonly author: string;
  readonly summary: string;
  readonly status: StoryStatus;
  readonly coverColor: string;
}

export interface PublishedStory {
  readonly slug: string;
  readonly chapterCount: number;
  readonly updatedAt: string | null;
}

export interface PublicationView {
  readonly publication: PublicationInfo | null;
  readonly rightsStatus: string;
  readonly published: PublishedStory | null;
  readonly readerAvailable: boolean;
}

export interface PublishStop {
  readonly number: number;
  readonly reason: StopReason;
}

export interface PublishResult {
  readonly slug: string;
  readonly chapterCount: number;
  readonly sent: number;
  readonly remaining: number;
  readonly stopped: PublishStop | null;
}

/** Service bỏ hẳn trường `null` khỏi JSON nên các trường này có thể vắng. */
export interface PublicationViewDto {
  readonly publication?: PublicationInfo;
  readonly rightsStatus: string;
  readonly published?: PublishedStory;
  readonly readerAvailable: boolean;
}

export interface PublishResultDto {
  readonly slug: string;
  readonly chapterCount: number;
  readonly sent: number;
  readonly remaining: number;
  readonly stopped?: PublishStop;
}

export interface PublicationForm extends PublicationInfo {
  readonly rightsCleared: boolean;
}

export interface PublicationRequest extends PublicationInfo {
  readonly rightsStatus?: 'UNKNOWN' | 'CLEARED';
}

export type FormErrors = Partial<Record<keyof PublicationForm, string>>;

export type PublishNotice =
  | { readonly kind: 'saved' | 'unpublished' | 'invalid' }
  | { readonly kind: 'published'; readonly result: PublishResult };
