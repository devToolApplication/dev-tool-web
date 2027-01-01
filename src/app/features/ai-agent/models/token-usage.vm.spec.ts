import { describe, expect, it } from 'vitest';
import type { TokenUsageReport } from './token-usage.model';
import { daysCsv, stepRows, totals } from './token-usage.vm';

const report: TokenUsageReport = {
  days: [
    { date: '2026-12-31', tasks: 1, newInput: 70, cachedInput: 30, output: 20 },
    { date: '2027-01-01', tasks: 2, newInput: 55, cachedInput: 15, output: 7 },
  ],
  models: [],
  steps: [
    { flowKey: 'chapter', stepKey: 'qa', stepName: 'Kiểm tra', calls: 1, reruns: 0, newInput: 63, cachedInput: 0, output: 0 },
    { flowKey: 'chapter', stepKey: 'write', stepName: 'Viết', calls: 1, reruns: 0, newInput: 37, cachedInput: 0, output: 0 },
    { flowKey: 'chapter', stepKey: 'old', stepName: 'Bước cũ', calls: 1, reruns: 0, newInput: 7, cachedInput: 0, output: 0 },
  ],
  providers: [],
  modelOptions: [],
  dataFrom: '2026-12-25',
};

describe('token-usage.vm', () => {
  it('calculates report totals including all token categories and task count', () => {
    expect(totals(report)).toEqual({ newInput: 125, cachedInput: 45, output: 27, total: 197, tasks: 3 });
  });

  it('separates current and legacy nodes and uses only current nodes as the percentage denominator', () => {
    const rows = stepRows(report, 'chapter', ['qa', 'write', 'not-run']);

    expect(rows.total).toBe(100);
    expect(rows.current.map(({ stepKey, total, percent, calls }) => ({ stepKey, total, percent, calls }))).toEqual([
      { stepKey: 'qa', total: 63, percent: 63, calls: 1 },
      { stepKey: 'write', total: 37, percent: 37, calls: 1 },
      { stepKey: 'not-run', total: 0, percent: 0, calls: 0 },
    ]);
    expect(rows.legacy.map((row) => row.stepKey)).toEqual(['old']);
    expect(rows.current.some((row) => Number.isNaN(row.percent))).toBe(false);
  });

  it('uses zero percentages for an empty report and builds the specified CSV columns', () => {
    const empty: TokenUsageReport = { ...report, days: [], models: [], steps: [] };
    const rows = stepRows(empty, 'chapter', ['not-run']);

    expect(totals(empty)).toEqual({ newInput: 0, cachedInput: 0, output: 0, total: 0, tasks: 0 });
    expect(rows.total).toBe(0);
    expect(rows.current[0]).toMatchObject({ calls: 0, percent: 0 });
    expect(Number.isNaN(rows.current[0].percent)).toBe(false);
    expect(daysCsv(report.days)).toBe([
      'date,tasks,newInput,cachedInput,output,total',
      '2026-12-31,1,70,30,20,120',
      '2027-01-01,2,55,15,7,77',
    ].join('\n'));
  });
});
