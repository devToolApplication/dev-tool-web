/** Đọc dữ liệu thô từ API: mọi kiểu `unknown` được thu hẹp ở một chỗ này. */
export type Dto = Record<string, unknown>;

export const isDto = (v: unknown): v is Dto => typeof v === 'object' && v !== null && !Array.isArray(v);

/** Object thô; không phải object thì `{}`. */
export const dto = (v: unknown): Dto => (isDto(v) ? v : {});

/** Mảng object thô; không phải mảng thì `[]`. */
export const dtoList = (v: unknown): Dto[] => (Array.isArray(v) ? v.filter(isDto) : []);

/** Mảng đã đúng hình dạng `T` theo hợp đồng API; không phải mảng thì `[]`. */
export function list<T>(v: unknown): readonly T[] {
  return Array.isArray(v) ? (v as T[]) : [];
}

export const numOr0 = (v: unknown): number => (typeof v === 'number' ? v : 0);
export const strOrNull = (v: unknown): string | null => (typeof v === 'string' ? v : null);
