import { describe, expect, it } from 'vitest';
import { toSetupRow } from '../../../models/setup/setup.mapper';
import { render } from '../../../testing/render';
import { SetupCodeCellComponent } from './setup-code-cell.component';

const row = (over: Record<string, unknown> = {}) => toSetupRow({ code: 'SELL_A', side: 'SELL', status: 'APPROVED', approvedVersion: 5, latestVersion: 6, ...over });
const renderCell = (cmp: typeof SetupCodeCellComponent, r: ReturnType<typeof row>): HTMLElement => render(cmp, { row: r }).el;

describe('SetupCodeCellComponent', () => {
  it('liên kết tới setup và đánh dấu hướng', () => {
    const el = renderCell(SetupCodeCellComponent, row({ side: 'BUY' }));
    expect(el.querySelector('a')?.textContent).toContain('SELL_A');
    expect(el.querySelector('.side--buy')).not.toBeNull();
    expect(el.querySelector('.side--sell')).toBeNull();
    expect(el.textContent).toContain('v5');
    expect(el.querySelector('tb-setup-status-badge')).toBeNull();
  });
  it('setup chưa duyệt kèm nhãn trạng thái và bản mới nhất', () => {
    const el = renderCell(SetupCodeCellComponent, row({ status: 'DRAFT', approvedVersion: null }));
    expect(el.textContent).toContain('v6');
    expect(el.querySelector('tb-setup-status-badge')).not.toBeNull();
  });
});
