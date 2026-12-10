import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import type { SetupRow } from '../../../models/setup/setup.model';
import { toDeltaVm } from '../setups-list.vm';

/** Ô chênh lệch so với run trước: CAGR và drawdown; chưa có run trước thì ghi "lần đầu". */
@Component({
  selector: 'tb-delta-cell',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    .delta { display: grid; gap: 2px; font-size: 12px; }
    .muted { color: var(--app-text-muted); }
  `,
  template: `
    @if (delta(); as d) {
      @if (d.cagr; as cagr) {
        <span class="delta">
          <span>CAGR <tb-metric-delta [value]="cagr.value" betterWhen="higher"></tb-metric-delta></span>
          @if (d.drawdown; as drawdown) {
            <span>DD <tb-metric-delta [value]="drawdown.value" betterWhen="lower"></tb-metric-delta></span>
          }
        </span>
      } @else {
        <span class="muted">{{ 'tradeBot.delta.first' | translateContent }}</span>
      }
    } @else {
      <span class="muted">—</span>
    }
  `,
})
export class DeltaCellComponent {
  readonly row = input.required<SetupRow>();
  protected readonly delta = computed(() => {
    const run = this.row().latestRun;
    return run ? toDeltaVm(run.deltaVsPrevious) : null;
  });
}
