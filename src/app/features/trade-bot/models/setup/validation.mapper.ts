import { dto, dtoList, numOr0 } from '../dto';
import type { SetupCheck, ValidationIssue } from './setup.model';

/**
 * Lấy lỗi theo trường từ phản hồi 400 của `/validate` (`HttpErrorResponse.error.data.errors`).
 * Đọc bằng duck-typing để model không import Angular. Lỗi khác (mạng, 5xx) trả `[]`.
 */
export function toValidationIssues(error: unknown): readonly ValidationIssue[] {
  const errors = dto(dto(dto(error)['error'])['data'])['errors'];
  return dtoList(errors).flatMap((e) =>
    typeof e['field'] === 'string' && typeof e['message'] === 'string' ? [{ field: e['field'], message: e['message'] }] : [],
  );
}

/** `data {valid, warmupBars, facts[]}` của `/validate` thành công. */
export function toSetupCheck(raw: unknown): SetupCheck {
  const d = dto(raw);
  const facts = Array.isArray(d['facts']) ? d['facts'].filter((x): x is string => typeof x === 'string') : [];
  return { warmupBars: numOr0(d['warmupBars']), facts };
}
