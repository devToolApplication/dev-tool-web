const MINUS = '−';
const DASH = '—';

function valid(v: number | null | undefined): v is number {
  return typeof v === 'number' && Number.isFinite(v);
}

export function formatNumber(v: number | null | undefined, digits = 0): string {
  return valid(v) ? v.toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits }) : DASH;
}

/** Giá trị đã là phần trăm (18.2 → "18.2%"). */
export function formatPercent(v: number | null | undefined, digits = 1): string {
  return valid(v) ? `${v.toFixed(digits)}%` : DASH;
}

/** Có dấu: "+1.40R", "−0.31R" (dấu trừ U+2212). */
export function formatSigned(v: number | null | undefined, digits = 2, suffix = ''): string {
  if (!valid(v)) {
    return DASH;
  }
  const abs = Math.abs(v).toFixed(digits);
  if (Number(abs) === 0) {
    return `${abs}${suffix}`;
  }
  return `${v < 0 ? MINUS : '+'}${abs}${suffix}`;
}

export function formatR(v: number | null | undefined): string {
  return formatSigned(v, 2, 'R');
}
