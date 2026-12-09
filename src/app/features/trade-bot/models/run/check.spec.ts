import { describe, expect, it } from 'vitest';
import { toCheckVm } from './check';

describe('toCheckVm', () => {
  it('thụt vốn trượt hiện "24.3% > 20%"', () => {
    const vm = toCheckVm({ key: 'maxDrawdownPct', value: 24.3, threshold: 20, op: 'LTE' });
    expect(vm.pass).toBe(false);
    expect(vm.valueText).toContain('24.3% > 20%');
  });
  it('số lệnh đạt hiện "312 ≥ 100"', () => {
    const vm = toCheckVm({ key: 'totalTrades', value: 312, threshold: 100, op: 'GTE' });
    expect(vm.pass).toBe(true);
    expect(vm.valueText).toBe('312 ≥ 100');
  });
  it('thiếu giá trị → không đạt, hiện —', () => {
    const vm = toCheckVm({ key: 'cagrPct', value: null, threshold: 15, op: 'GTE' });
    expect(vm.pass).toBe(false);
    expect(vm.valueText).toContain('—');
  });
});
