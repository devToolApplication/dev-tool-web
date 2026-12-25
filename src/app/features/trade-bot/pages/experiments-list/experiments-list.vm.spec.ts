import { describe, expect, it } from 'vitest';
import { toExperiment } from '../../models/experiment/experiment.mapper';
import { formatDateTime } from '../../../../shared/utils/date-time';
import { budgetPct, buildExperimentsTableConfig, validateBudget } from './experiments-list.vm';

describe('experiments-list.vm', () => {
  it('validateBudget: 0, 201, số lẻ và rỗng đều lỗi; 1, 50, 200 hợp lệ', () => {
    expect(validateBudget(0)).toBe('tradeBot.exploreIdea.budgetRange');
    expect(validateBudget(201)).toBe('tradeBot.exploreIdea.budgetRange');
    expect(validateBudget(2.5)).toBe('tradeBot.exploreIdea.budgetInvalid');
    expect(validateBudget(null)).toBe('tradeBot.exploreIdea.budgetInvalid');
    for (const ok of [1, 50, 200]) expect(validateBudget(ok)).toBeNull();
  });
  it('budgetPct kẹp biên và xử lý ngân sách 0', () => {
    expect(budgetPct({ used: 10, maxRuns: 40 })).toBe(25);
    expect(budgetPct({ used: 300, maxRuns: 200 })).toBe(100);
    expect(budgetPct({ used: 5, maxRuns: 0 })).toBe(0);
  });
  it('cấu hình bảng: ĐẠT / tổng và trạng thái dịch', () => {
    const e = toExperiment({ id: 'e', status: 'CLOSED', runsSummary: { pass: 3, running: 0, total: 9 } });
    const cfg = buildExperimentsTableConfig((k) => `T:${k}`);
    expect(cfg.rowKey(e)).toBe('e');
    expect(cfg.columns.find((c) => c.key === 'pass')?.value?.(e)).toBe('3 / 9');
    expect(cfg.columns.find((c) => c.key === 'status')?.value?.(e)).toBe('T:tradeBot.experiments.status.CLOSED');
    expect(cfg.columns.find((c) => c.key === 'budget')?.customTemplateKey).toBe('budget');
  });
  it('ngày tạo theo chuẩn dd/MM/yyyy HH:mm', () => {
    const e = toExperiment({ id: 'e', createdAt: '2026-03-04T05:06:00' });
    expect(buildExperimentsTableConfig().columns.find((c) => c.key === 'createdAt')?.value?.(e)).toBe(formatDateTime(e.createdAt));
  });
});
