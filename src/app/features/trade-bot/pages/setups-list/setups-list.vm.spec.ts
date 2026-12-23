import { describe, expect, it } from 'vitest';
import { buildSetupsTableConfig, quickFilterId, quickFilterParams, toQuickFilters } from './setups-list.vm';
import type { SetupRow } from '../../models/setup/setup.model';

describe('buildSetupsTableConfig', () => {
  const cfg = buildSetupsTableConfig();
  it('6 cột đúng thứ tự mockup', () => {
    expect(cfg.columns.map((c) => c.key)).toEqual(['code', 'latestRun', 'cagrPct', 'maxDrawdownPct', 'live30', 'awaiting']);
  });
  it('rowKey là mã setup; mobile dạng thẻ; CAGR sắp xếp được', () => {
    expect(cfg.rowKey({ code: 'X' } as SetupRow)).toBe('X');
    expect(cfg.mobileLayout).toBe('cards');
    expect(cfg.columns.find((c) => c.key === 'cagrPct')?.sortable).toBe(true);
  });
  it('thụt vốn vượt ngưỡng → tone danger', () => {
    const col = cfg.columns.find((c) => c.key === 'maxDrawdownPct')!;
    expect(col.tone?.({ latestRun: { maxDrawdownPct: 24.3 } } as SetupRow)).toBe('danger');
    expect(col.tone?.({ latestRun: { maxDrawdownPct: 14 } } as SetupRow)).toBeNull();
  });
  it('thiếu giá trị hiện null (bảng hiển thị —)', () => {
    const col = cfg.columns.find((c) => c.key === 'cagrPct')!;
    expect(col.value?.({ latestRun: null } as SetupRow)).toBeNull();
  });
});

describe('lọc nhanh', () => {
  it('suy ra chip đang chọn từ tiêu chí', () => {
    expect(quickFilterId({})).toBe('all');
    expect(quickFilterId({ status: 'APPROVED' })).toBe('approved');
    expect(quickFilterId({ verdict: 'FAIL' })).toBe('fail');
    expect(quickFilterId({ status: 'DRAFT' })).toBe('draft');
    expect(quickFilterId({ awaitingAi: true })).toBe('ai');
    expect(quickFilterId({ status: 'DISABLED' })).toBeNull();
  });
  it('mỗi chip đặt đúng query và xoá các query lọc nhanh khác', () => {
    expect(quickFilterParams('fail')).toEqual({ status: null, verdict: 'FAIL', awaitingAi: null, page: null });
    expect(quickFilterParams('all')).toEqual({ status: null, verdict: null, awaitingAi: null, page: null });
  });
  it('chỉ chip Tất cả và Đang chạy có số (API không trả số cho chip khác)', () => {
    const chips = toQuickFilters({ approved: 4, total: 12, latestPass: 5, live30Signals: 0, live30R: 0, awaitingAiThreads: 3 });
    expect(chips.map((c) => c.count ?? null)).toEqual([12, 4, null, null, null]);
  });
});
