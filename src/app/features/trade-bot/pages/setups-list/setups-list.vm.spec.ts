import { describe, expect, it } from 'vitest';
import { buildSetupsTableConfig, toDeltaVm } from './setups-list.vm';
import type { SetupRow } from '../../models/setup/setup.model';

describe('buildSetupsTableConfig', () => {
  const cfg = buildSetupsTableConfig();
  it('10 cột đúng thứ tự mockup', () => {
    expect(cfg.columns.map((c) => c.key)).toEqual(['code', 'version', 'status', 'latestRun', 'cagrPct', 'maxDrawdownPct', 'profitable', 'delta', 'live30', 'awaiting']);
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

describe('toDeltaVm', () => {
  it('CAGR +0.8 tốt, thụt vốn +7.4 xấu', () => {
    const vm = toDeltaVm({ cagrPct: 0.8, maxDrawdownPct: 7.4 });
    expect(vm.first).toBe(false);
    expect(vm.cagr?.tone).toBe('good');
    expect(vm.drawdown?.tone).toBe('bad');
  });
  it('thụt vốn giảm là tốt, CAGR giảm là xấu', () => {
    const vm = toDeltaVm({ cagrPct: -1, maxDrawdownPct: -2 });
    expect(vm.cagr?.tone).toBe('bad');
    expect(vm.drawdown?.tone).toBe('good');
  });
  it('null → lần đầu', () => {
    expect(toDeltaVm(null)).toEqual({ first: true, cagr: null, drawdown: null });
  });
});
