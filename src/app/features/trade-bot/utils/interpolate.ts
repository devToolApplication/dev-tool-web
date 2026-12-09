/** Thay `{name}` bằng giá trị trong `params`. I18nService chưa nội suy tham số nên feature tự làm. */
export function interpolate(text: string, params: Readonly<Record<string, string | number>> = {}): string {
  return text.replace(/\{(\w+)\}/g, (m, k: string) => (k in params ? String(params[k]) : m));
}
