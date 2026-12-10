import { describe, expect, it } from 'vitest';
import { toSetupRow } from '../../../models/setup/setup.mapper';
import { render } from '../../../testing/render';
import { Live30dCellComponent } from './live-30d-cell.component';

const row = (over: Record<string, unknown> = {}) => toSetupRow({ code: 'SELL_A', side: 'SELL', status: 'APPROVED', approvedVersion: 5, latestVersion: 6, ...over });
const renderCell = (cmp: typeof Live30dCellComponent, r: ReturnType<typeof row>): HTMLElement => render(cmp, { row: r }).el;

describe('Live30dCellComponent', () => {
  it('không có dữ liệu → "—"; có dữ liệu → số tín hiệu và R có dấu', () => {
    expect(renderCell(Live30dCellComponent, row()).textContent?.trim()).toBe('—');
    const el = renderCell(Live30dCellComponent, row({ live30d: { signals: 12, totalR: 3.5 } }));
    expect(el.textContent).toContain('12');
    expect(el.querySelector('.pos')).not.toBeNull();
    expect(renderCell(Live30dCellComponent, row({ live30d: { signals: 4, totalR: -1 } })).querySelector('.neg')).not.toBeNull();
  });
});
