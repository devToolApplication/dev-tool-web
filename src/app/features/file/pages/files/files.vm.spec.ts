import { describe, expect, it } from 'vitest';
import { formatBytes, formatDate, mimeOfKind, previewKind } from './files.vm';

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

  it('ngày thiếu hiện gạch', () => {
    expect(formatDate(null, 'vi-VN')).toBe('—');
  });

  it('SVG không xem trước được vì BE chỉ cho tải', () => {
    expect(previewKind('image/svg+xml')).toBe('none');
    expect(previewKind('image/png')).toBe('image');
  });

  it('chip tài liệu gồm cả file text', () => {
    expect(mimeOfKind('document')).toBe('application/,text/');
  });
});
