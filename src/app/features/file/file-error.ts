import { extractErrorCode, extractErrorMessage } from '@core/http/error-message';

/** Mã lỗi của file-mcrs có câu dịch `file.error.<mã>`. */
const TRANSLATED: ReadonlySet<string> = new Set(
  Array.from({ length: 14 }, (_, index) => `FILE_${String(index + 1).padStart(2, '0')}`),
);
/** Lỗi gắn với một dòng cấu hình: BE ghi tên khoá ở cuối thông báo. */
const PER_ROW: ReadonlySet<string> = new Set(['FILE_11', 'FILE_12', 'FILE_13']);

export function fileErrorMessage(error: unknown, t: (key: string) => string): string | null {
  const code = extractErrorCode(error);
  const message = extractErrorMessage(error);
  if (!code || !TRANSLATED.has(code)) {
    return message;
  }
  const key = PER_ROW.has(code) ? message?.split(': ')[1] : undefined;
  return key ? `${t(`file.error.${code}`)} (${key})` : t(`file.error.${code}`);
}
