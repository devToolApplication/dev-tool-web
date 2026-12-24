import type { QuickFilter } from '@shared/ui/layout/quick-filters/quick-filters.component';
import type { TableConfig } from '@shared/ui/patterns/table/table-config.model';
import type { StoredFile } from '../../models/file.model';

export type FileKind = 'all' | 'image' | 'audio' | 'document';

export const FILE_KIND_FILTERS: readonly QuickFilter[] = [
  { id: 'all', label: 'file.files.kind.all' },
  { id: 'image', label: 'file.files.kind.image' },
  { id: 'audio', label: 'file.files.kind.audio' },
  { id: 'document', label: 'file.files.kind.document' },
];

/** Tiền tố mimeType gửi BE cho mỗi chip lọc. */
const KIND_MIME: Record<FileKind, string | null> = {
  all: null,
  image: 'image/',
  audio: 'audio/',
  document: 'application/,text/',
};

export function mimeOfKind(kind: string): string | null {
  return KIND_MIME[kind as FileKind] ?? null;
}

export function previewKind(mimeType: string | null): 'image' | 'audio' | 'none' {
  // BE chỉ cho tải SVG (SVG chạy được script) nên không xem trước được.
  if (mimeType?.startsWith('image/') && !mimeType.startsWith('image/svg')) {
    return 'image';
  }
  return mimeType?.startsWith('audio/') ? 'audio' : 'none';
}

export function formatBytes(size: number | null): string {
  if (size === null) {
    return '—';
  }
  if (size < 1024) {
    return `${size} B`;
  }
  const units = ['KB', 'MB', 'GB'];
  let value = size / 1024;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit += 1;
  }
  return `${Number(value.toFixed(1))} ${units[unit]}`;
}

export function formatDate(value: Date | null, locale: string): string {
  return value
    ? new Intl.DateTimeFormat(locale, { dateStyle: 'short', timeStyle: 'short' }).format(value)
    : '—';
}

export function buildFilesTableConfig(): TableConfig<StoredFile> {
  return {
    rowKey: (row) => row.id,
    mobileLayout: 'cards',
    emptyTitle: 'file.files.empty',
    emptyDescription: 'file.files.emptyHint',
    columns: [
      {
        key: 'name',
        header: 'file.files.col.name',
        type: 'custom',
        customTemplateKey: 'name',
        mobilePriority: 1,
      },
      {
        key: 'size',
        header: 'file.files.col.size',
        type: 'custom',
        customTemplateKey: 'size',
        mobilePriority: 2,
        width: '110px',
      },
      {
        key: 'storage',
        header: 'file.files.col.storage',
        type: 'custom',
        customTemplateKey: 'storage',
        hideBelow: 'lg',
        width: '170px',
      },
      {
        key: 'createdAt',
        header: 'file.files.col.createdAt',
        type: 'custom',
        customTemplateKey: 'createdAt',
        hideBelow: 'md',
        width: '150px',
      },
      {
        key: 'actions',
        header: 'file.files.col.actions',
        type: 'custom',
        customTemplateKey: 'actions',
        mobilePriority: 3,
        width: '150px',
        align: 'end',
      },
    ],
  };
}
