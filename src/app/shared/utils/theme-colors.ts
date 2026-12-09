export function resolveThemeColor(tokenName: string, fallbackTokenName?: string): string {
  if (typeof document === 'undefined') {
    return '';
  }

  const styles = getComputedStyle(document.documentElement);
  const value = styles.getPropertyValue(tokenName).trim();
  if (value) {
    return value;
  }

  if (fallbackTokenName) {
    return styles.getPropertyValue(fallbackTokenName).trim();
  }

  return '';
}

export function resolveCssColor(value: string | undefined, fallbackTokenName?: string): string {
  const normalized = String(value ?? '').trim();
  if (!normalized) {
    return fallbackTokenName ? resolveThemeColor(fallbackTokenName) : '';
  }

  if (normalized.startsWith('var(') && normalized.endsWith(')')) {
    return resolveThemeColor(normalized.slice(4, -1).trim(), fallbackTokenName);
  }

  return normalized;
}

export interface ChartPalette {
  readonly bg: string;
  readonly grid: string;
  readonly text: string;
  readonly up: string;
  readonly down: string;
  readonly zone: string;
  readonly ma: string;
  readonly ai: string;
  readonly ok: string;
  readonly bad: string;
  readonly primary: string;
  readonly muted: string;
}

/** Đọc màu chart từ token `--app-*` của theme đang bật (gọi lại khi đổi theme). */
export function readChartPalette(): ChartPalette {
  return {
    bg: resolveThemeColor('--app-chart-bg'),
    grid: resolveThemeColor('--app-chart-grid'),
    text: resolveThemeColor('--app-text-muted'),
    up: resolveThemeColor('--app-candle-up'),
    down: resolveThemeColor('--app-candle-down'),
    zone: resolveThemeColor('--app-chart-zone'),
    ma: resolveThemeColor('--app-chart-ma'),
    ai: resolveThemeColor('--app-ai-text'),
    ok: resolveThemeColor('--app-ok'),
    bad: resolveThemeColor('--app-bad'),
    primary: resolveThemeColor('--app-primary'),
    muted: resolveThemeColor('--app-text-muted'),
  };
}

/** `#rrggbb` + alpha → `rgba(...)`; giá trị khác hex giữ nguyên. */
export function withAlpha(color: string, alpha: number): string {
  const m = /^#([0-9a-f]{6})$/i.exec(color.trim());
  if (!m) {
    return color;
  }
  const n = parseInt(m[1], 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
}
