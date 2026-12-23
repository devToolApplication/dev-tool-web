import { describe, expect, it } from 'vitest';
import { criteriaText } from './experiment-detail.vm';

describe('criteriaText', () => {
  it('viết ngưỡng quen thuộc thành câu, giữ khoá lạ', () => {
    expect(criteriaText({ minCagrPct: 12, maxDrawdownPct: 25, foo: 1 }, (k) => k.split('.').at(-1) as string)).toBe('minCagrPct ≥ 12% · maxDrawdownPct ≤ 25% · foo: 1');
  });
});

describe('criteriaText: khoá thật của BE', () => {
  it('cả tám ngưỡng đều có nhãn, đúng dấu và đơn vị', () => {
    const be = { oosYears: 3, totalTrades: 100, profitableInstrumentsPct: 70, minInstrumentTrades: 5, minInstrumentWindows: 2, maxDrawdownPct: 20, cagrPct: 15, worstYearPct: -10 };
    expect(criteriaText(be, (k) => k.split('.').at(-1) as string)).toBe(
      'oosYears ≥ 3 · totalTrades ≥ 100 · profitableInstrumentsPct ≥ 70% · minInstrumentTrades ≥ 5 · minInstrumentWindows ≥ 2 · maxDrawdownPct ≤ 20% · cagrPct ≥ 15% · worstYearPct ≥ -10%',
    );
  });
});
