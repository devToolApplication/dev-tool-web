import { describe, expect, it } from 'vitest';
import { render } from '../../../testing/render';
import { OpsBacktestQueueComponent } from './ops-backtest-queue.component';

const item = (runId: string, status: string) => ({ runId, position: 1, setupCode: 'S1', status, createdBy: 'an', byAi: false, etaSec: 30 });

describe('OpsBacktestQueueComponent', () => {
  it('hiện bảng hàng đợi và danh sách run lỗi gần đây', () => {
    const { el } = render(OpsBacktestQueueComponent, { queue: [item('r1', 'QUEUED')], failed: [{ runId: 'r9', setupCode: 'S1', errorMessage: 'Hết dữ liệu', at: 1 }] });
    expect(el.querySelector('app-table')).not.toBeNull();
    expect(el.textContent).toContain('r9');
    expect(el.textContent).toContain('Hết dữ liệu');
  });
  it('chỉ có nút Huỷ khi có quyền vận hành', () => {
    const withRight = render(OpsBacktestQueueComponent, { queue: [item('r1', 'QUEUED')], canOperate: true }).el;
    const without = render(OpsBacktestQueueComponent, { queue: [item('r1', 'QUEUED')], canOperate: false }).el;
    expect(withRight.querySelectorAll('button').length).toBeGreaterThan(without.querySelectorAll('button').length);
  });
});
