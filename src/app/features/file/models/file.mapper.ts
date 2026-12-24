import type { FileDto, StoredFile } from './file.model';

function toDate(value: string | null | undefined): Date | null {
  if (!value) {
    return null;
  }
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function toStoredFile(dto: FileDto): StoredFile {
  return {
    id: dto.id,
    storageId: dto.storageId,
    name: dto.fileName,
    mimeType: dto.mimeType || null,
    size: dto.size ?? null,
    createdAt: toDate(dto.createdAt),
  };
}
