import { HttpParams } from '@angular/common/http';

type ParamValue = string | number | boolean | Date | null | undefined;

function toText(value: Exclude<ParamValue, null | undefined>): string {
  return value instanceof Date ? value.toISOString() : String(value);
}

/** Chuyển object tiêu chí thành HttpParams: bỏ null/undefined/'' ; mảng thành nhiều giá trị cùng khoá. */
export function toHttpParams(criteria: object): HttpParams {
  let params = new HttpParams();
  for (const [key, raw] of Object.entries(criteria as Record<string, ParamValue | ParamValue[]>)) {
    const values = Array.isArray(raw) ? raw : [raw];
    for (const value of values) {
      if (value === null || value === undefined || value === '') {
        continue;
      }
      params = params.append(key, toText(value));
    }
  }
  return params;
}
