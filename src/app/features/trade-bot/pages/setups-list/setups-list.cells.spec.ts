import { Type } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { beforeEach, describe, expect, it } from 'vitest';
import { toSetupRow } from '../../models/setup/setup.mapper';
import { TradeBotModule } from '../../trade-bot.module';
import { DeltaCellComponent } from './cells/delta-cell.component';
import { LatestRunCellComponent } from './cells/latest-run-cell.component';
import { Live30dCellComponent } from './cells/live-30d-cell.component';
import { SetupCodeCellComponent } from './cells/setup-code-cell.component';

const row = (over: Record<string, unknown> = {}) => toSetupRow({ code: 'SELL_A', side: 'SELL', status: 'APPROVED', approvedVersion: 5, latestVersion: 6, ...over });

function render<T>(cmp: Type<T>, r: ReturnType<typeof row>): HTMLElement {
  const f = TestBed.createComponent(cmp);
  f.componentRef.setInput('row', r);
  f.detectChanges();
  return f.nativeElement as HTMLElement;
}

describe('setups-list cells', () => {
  beforeEach(() => TestBed.configureTestingModule({ imports: [TradeBotModule], providers: [provideRouter([])] }));

  it('SetupCodeCell: liên kết tới setup và đánh dấu hướng', () => {
    const el = render(SetupCodeCellComponent, row({ side: 'BUY' }));
    expect(el.querySelector('a')?.textContent).toContain('SELL_A');
    expect(el.querySelector('.side--buy')).not.toBeNull();
    expect(el.querySelector('.side--sell')).toBeNull();
  });

  it('LatestRunCell: chưa có run → "chưa có"; đang chạy → tiến độ; xong → verdict và check trượt', () => {
    expect(render(LatestRunCellComponent, row()).querySelector('.muted')).not.toBeNull();
    expect(render(LatestRunCellComponent, row({ latestRun: { runId: 'r1', status: 'RUNNING', progressPct: 40 } })).querySelector('app-progress-meter')).not.toBeNull();
    const done = render(LatestRunCellComponent, row({ latestRun: { runId: 'r2', status: 'DONE', pass: false, failedChecks: [{ name: 'maxDrawdownPct', threshold: 20, actual: 24.3 }] } }));
    expect(done.querySelector('tb-verdict-badge')).not.toBeNull();
    expect(done.querySelector('.run__fail')?.textContent).toContain('24.3');
  });

  it('DeltaCell: không có run → "—"; run đầu tiên → "lần đầu"; có run trước → hai chỉ số', () => {
    expect(render(DeltaCellComponent, row()).textContent?.trim()).toBe('—');
    expect(render(DeltaCellComponent, row({ latestRun: { runId: 'r1', status: 'DONE', deltaVsPrevious: null } })).querySelector('tb-metric-delta')).toBeNull();
    const withDelta = render(DeltaCellComponent, row({ latestRun: { runId: 'r1', status: 'DONE', deltaVsPrevious: { cagrPct: 2, maxDrawdownPct: -1 } } }));
    expect(withDelta.querySelectorAll('tb-metric-delta')).toHaveLength(2);
  });

  it('Live30dCell: không có dữ liệu → "—"; có dữ liệu → số tín hiệu và R có dấu', () => {
    expect(render(Live30dCellComponent, row()).textContent?.trim()).toBe('—');
    const el = render(Live30dCellComponent, row({ live30d: { signals: 12, totalR: 3.5 } }));
    expect(el.textContent).toContain('12');
    expect(el.querySelector('.pos')).not.toBeNull();
    expect(render(Live30dCellComponent, row({ live30d: { signals: 4, totalR: -1 } })).querySelector('.neg')).not.toBeNull();
  });
});
