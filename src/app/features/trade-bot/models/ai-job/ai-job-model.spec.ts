import { describe, expect, it } from 'vitest';
import { targetKey } from './ai-job-target';
import { toJobChipVm } from './ai-job.vm';

describe('targetKey', () => {
  it('đúng quy ước backend', () => {
    expect(targetKey('REVIEW_RUN', { runId: 'r' })).toBe('REVIEW_RUN:r');
    expect(targetKey('REPLY_THREADS', { threadIds: ['b', 'a'] })).toBe('REPLY_THREADS:a,b');
    expect(targetKey('REPLY_THREADS', { scope: 'ALL_AWAITING' })).toBe('REPLY_THREADS:ALL_AWAITING');
    expect(targetKey('COMPARE_RUNS', { runA: 'a', runB: 'b' })).toBe('COMPARE_RUNS:a:b');
    expect(targetKey('EXPLORE_IDEA', { idea: 'x' })).toBe(targetKey('EXPLORE_IDEA', { idea: 'x' }));
    expect(targetKey('EXPLORE_IDEA', { idea: 'x' })).not.toBe(targetKey('EXPLORE_IDEA', { idea: 'y' }));
  });
});

describe('toJobChipVm', () => {
  it('REPLY_THREADS usage → params {calls, limit}', () => {
    const vm = toJobChipVm({ type: 'REPLY_THREADS', status: 'RUNNING', usage: { apiCalls: 9, backtests: 0 }, limits: { apiCalls: 80, backtests: 0 } });
    expect(vm.params).toEqual({ calls: 9, limit: 80 });
    expect(vm.usageText).toBe('tradeBot.aiJob.usage.calls');
    expect(vm.variant).toBe('ai');
  });
  it('có backtest → thêm params backtest', () => {
    const vm = toJobChipVm({ type: 'EXPLORE_IDEA', status: 'RUNNING', usage: { apiCalls: 12, backtests: 3 }, limits: { apiCalls: 60, backtests: 20 } });
    expect(vm.params).toEqual({ calls: 12, limit: 60, backtests: 3, backtestLimit: 20 });
    expect(vm.usageText).toBe('tradeBot.aiJob.usage.withBacktests');
  });
});
