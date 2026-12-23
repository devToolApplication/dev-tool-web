/** Ngưỡng của `Criteria` (BE): dấu so sánh và đơn vị. `min*` là tên cũ trong dữ liệu mock. */
const BOUNDS: Readonly<Record<string, readonly [string, string]>> = {
  oosYears: ['≥', ''],
  totalTrades: ['≥', ''],
  profitableInstrumentsPct: ['≥', '%'],
  minInstrumentTrades: ['≥', ''],
  minInstrumentWindows: ['≥', ''],
  maxDrawdownPct: ['≤', '%'],
  cagrPct: ['≥', '%'],
  worstYearPct: ['≥', '%'],
  minCagrPct: ['≥', '%'],
  minProfitableInstrumentsPct: ['≥', '%'],
};

/** Ngưỡng áp dụng thành một dòng đọc được; khoá lạ giữ nguyên tên để không mất thông tin. */
export function criteriaText(criteria: Readonly<Record<string, unknown>>, t: (key: string) => string): string {
  return Object.entries(criteria)
    .map(([key, value]) => {
      const bound = BOUNDS[key];
      return bound ? `${t(`tradeBot.experiments.criterion.${key}`)} ${bound[0]} ${String(value)}${bound[1]}` : `${key}: ${JSON.stringify(value)}`;
    })
    .join(' · ');
}
