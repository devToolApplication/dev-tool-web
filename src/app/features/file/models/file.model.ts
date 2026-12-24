export interface FileDto {
  id: string;
  storageId: string;
  fileName: string;
  mimeType?: string | null;
  /** Byte. API Java cũ không trả trường này. */
  size?: number | null;
  createdAt?: string | null;
}

export interface StoredFile {
  readonly id: string;
  readonly storageId: string;
  readonly name: string;
  readonly mimeType: string | null;
  readonly size: number | null;
  readonly createdAt: Date | null;
}

export interface FileSearchCriteria {
  readonly fileName: string | null;
  readonly storageId: string | null;
  readonly mimeType: string | null;
  readonly page: number;
  readonly size: number;
}
