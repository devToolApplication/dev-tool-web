const BOUNDS: Readonly<Record<string, string>> = { minCagrPct: '≥', maxDrawdownPct: '≤', minProfitableInstrumentsPct: '≥' };

/** Ngưỡng áp dụng thành một dòng đọc được; khoá lạ giữ nguyên tên để không mất thông tin. */
export function criteriaText(criteria: Readonly<Record<string, unknown>>, t: (key: string) => string): string {
  return Object.entries(criteria)
    .map(([key, value]) => (BOUNDS[key] ? `${t(`tradeBot.experiments.criterion.${key}`)} ${BOUNDS[key]} ${String(value)}%` : `${key}: ${JSON.stringify(value)}`))
    .join(' · ');
}
