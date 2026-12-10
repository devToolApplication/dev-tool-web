/** Giá trị phát ra từ app-select / app-select-button. */
export type SelectEmitted = string | number | boolean | null;

export function toStringOrNull(value: SelectEmitted): string | null {
  return value === null || value === undefined ? null : String(value);
}

export function toNumberOrNull(value: SelectEmitted): number | null {
  if (value === null || value === undefined || value === '' || typeof value === 'boolean') return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

/** Thu hẹp giá trị phát ra về một union literal; trả null nếu không thuộc tập cho phép. */
export function toOneOf<T extends string>(value: SelectEmitted, allowed: readonly T[]): T | null {
  return allowed.find((a) => a === value) ?? null;
}

/** Chuyển giá trị bất kỳ từ control thành số hữu hạn; không phải số → null. */
export function toFiniteNumber(value: unknown): number | null {
  if (value === null || value === undefined || value === '' || typeof value === 'boolean') return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}
