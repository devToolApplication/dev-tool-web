import { describe, expect, it } from 'vitest';
import { formatDateTime } from '@shared/utils/date-time';
import { buildFilesTableConfig, formatBytes, mimeOfKind, previewKind } from './files.vm';

describe('files vm', () => {
  it('đổi dung lượng sang đơn vị đọc được', () => {
    expect(formatBytes(null)).toBe('—');
    expect(formatBytes(512)).toBe('512 B');
    expect(formatBytes(190_464)).toBe('186 KB');
    expect(formatBytes(4_404_019)).toBe('4.2 MB');
  });

  it('chip lọc đổi thành tiền tố mimeType', () => {
    expect(mimeOfKind('all')).toBeNull();
    expect(mimeOfKind('audio')).toBe('audio/');
  });

  it('chỉ xem trước ảnh và audio', () => {
    expect(previewKind('image/webp')).toBe('image');
    expect(previewKind('audio/mpeg')).toBe('audio');
    expect(previewKind('application/pdf')).toBe('none');
    expect(previewKind(null)).toBe('none');
  });

  it('định dạng ngày theo chuẩn chung', () => {
    expect(formatDateTime('2026-12-24T02:00:00Z')).toMatch(/^24\/12\/2026 \d{2}:00$/);
  });

  it('ẩn xóa khi thiếu FILE_WRITE nhưng vẫn giữ copy và download', () => {
    expect(buildFilesTableConfig(false).rowActions?.map((action) => action.id)).toEqual([
      'copy',
      'download',
    ]);
  });

  it('thêm xóa khi có FILE_WRITE', () => {
    expect(buildFilesTableConfig(true).rowActions?.map((action) => action.id)).toEqual([
      'copy',
      'download',
      'delete',
    ]);
  });

  it('SVG không xem trước được vì BE chỉ cho tải', () => {
    expect(previewKind('image/svg+xml')).toBe('none');
    expect(previewKind('image/png')).toBe('image');
  });

  it('chip tài liệu gồm cả file text', () => {
    expect(mimeOfKind('document')).toBe('application/,text/');
  });
});
