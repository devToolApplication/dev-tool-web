import type { ValidationIssue } from './setup.model';

/** Khối thoát lệnh có chỗ hiện lỗi trên form; khối khác (trailing, chốt từng phần) báo ở đầu trang. */
const EXIT_BLOCKS = ['stopLoss', 'takeProfit', 'timeExit', 'guards'];

/** BE đặt tên đường dẫn khác form (`sl`, `tp`, `exit`, `partialTp`). */
const BE_PATHS: readonly (readonly [RegExp, string])[] = [
  [/^sl(?=\.|$)/, 'stopLoss'],
  [/^tp(?=\.|$)/, 'takeProfit'],
  [/^exit(?=\.)/, 'timeExit'],
  [/^partialTp(?=\.|$)/, 'partialTakeProfit'],
];

export const isExitField = (field: string): boolean =>
  EXIT_BLOCKS.some((b) => field === b || field.startsWith(`${b}.`));

/** Lỗi `/validate` → đường dẫn theo form; lỗi ở ô thoát lệnh đổi sang câu đã dịch, nơi khác giữ thông báo của BE. */
export function toDraftIssueText(issue: ValidationIssue): { field: string; message: string } {
  const field = BE_PATHS.reduce((path, [from, to]) => path.replace(from, to), issue.field);
  if (!isExitField(field)) return { field, message: issue.message };
  const key = issue.code === 'PARAM_OUT_OF_RANGE' ? 'outOfRange' : 'invalidValue';
  return { field, message: `tradeBot.setupCreate.issue.${key}` };
}
