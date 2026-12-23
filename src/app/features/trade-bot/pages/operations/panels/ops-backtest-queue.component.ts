import { ChangeDetectionStrategy, Component, computed, inject, input, output, signal } from '@angular/core';
import { I18nService } from '@core/i18n/i18n.service';
import type { OpsFailedRun, OpsQueueItem } from '../../../models/ops/ops.model';
import { buildQueueTableConfig, canCancel, filterQueue, queueCounts, queueData } from '../operations.vm';
import type { QueueFilter } from '../operations.vm';

/** Hàng đợi backtest: lọc Tất cả / Của AI / Của tôi, nút Huỷ (cần quyền vận hành), danh sách FAILED gần đây. */
@Component({
  selector: 'tb-ops-backtest-queue',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    :host { display: block; min-width: 0; }
    .grid { display: grid; gap: 12px; }
    .h { margin: 0; font-size: 0.75rem; font-weight: 600; color: var(--app-text-muted); }
    ul { margin: 0; padding: 0; list-style: none; display: grid; gap: 6px; }
    li { padding: 8px 12px; border-radius: 8px; background: var(--app-bad-bg); color: var(--app-bad); font-size: 0.8125rem; overflow-wrap: anywhere; }
  `,
  template: `
    <app-section-panel title="tradeBot.operations.queue.title" [error]="error()" (retry)="retry.emit()">
      <div class="grid">
        @if (has().by) {
          <app-select-button [options]="options()" [value]="filter()" [allowEmpty]="false" (valueChange)="setFilter($event)"></app-select-button>
        }
        <app-table [config]="config()" [rows]="rows()" [loading]="false">
          <ng-template appTableCell="actions" let-row>
            @if (canOperate()) {
              <app-button variant="secondary" size="sm" label="tradeBot.operations.queue.cancel" [disabled]="!cancellable(row) || cancelling().has(row.runId)" (buttonClick)="cancel.emit(row.runId)"></app-button>
            }
          </ng-template>
        </app-table>
        @if (failed().length) {
          <p class="h">{{ 'tradeBot.operations.queue.failed' | translateContent }}</p>
          <ul>@for (f of failed(); track f.runId) { <li><strong>{{ f.runId }}</strong> · {{ f.setupCode }} — {{ f.errorMessage }}</li> }</ul>
        }
      </div>
    </app-section-panel>
  `,
})
export class OpsBacktestQueueComponent {
  private readonly i18n = inject(I18nService);
  readonly queue = input<readonly OpsQueueItem[] | null>(null);
  readonly failed = input<readonly OpsFailedRun[]>([]);
  readonly canOperate = input(false);
  readonly cancelling = input<ReadonlySet<string>>(new Set());
  readonly error = input<string | null>(null);
  readonly cancel = output<string>();
  readonly retry = output<void>();
  protected readonly filter = signal<QueueFilter>('all');
  protected readonly cancellable = canCancel;
  protected readonly has = computed(() => queueData(this.queue() ?? []));
  protected setFilter(v: string | number | boolean | null): void {
    this.filter.set(v === 'ai' || v === 'mine' ? v : 'all');
  }
  protected readonly rows = computed(() => filterQueue(this.queue() ?? [], this.filter()));
  protected readonly config = computed(() => {
    this.i18n.language();
    return buildQueueTableConfig((k) => this.i18n.t(k), this.has());
  });
  protected readonly options = computed(() => {
    const c = queueCounts(this.queue() ?? []);
    this.i18n.language();
    return (['all', 'ai', 'mine'] as const).map((k) => ({ label: `${this.i18n.t(`tradeBot.operations.queue.filter.${k}`)} ${c[k]}`, value: k }));
  });
}
