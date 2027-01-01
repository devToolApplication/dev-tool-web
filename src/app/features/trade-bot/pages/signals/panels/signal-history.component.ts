import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { I18nService } from '@core/i18n/i18n.service';
import type { TableConfig, TablePage } from '@shared/ui/patterns/table/table-config.model';
import type { Signal } from '../../../models/signal/signal.model';
import { buildSignalsTableConfig } from '../signals.vm';

/** Lịch sử tín hiệu phân trang; dòng mới từ realtime nổi bật 5 giây, bấm dòng mở chart. */
@Component({
  selector: 'tb-signal-history',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    :host { display: block; min-width: 0; }
    .card { padding: 16px; border: 1px solid var(--app-border); border-radius: 12px; background: var(--app-surface); display: grid; gap: 10px; min-width: 0; }
    h3 { margin: 0; font-size: 1rem; }
    .grade { display: grid; justify-items: start; gap: var(--app-space-1); min-width: 0; }
    .grade__comment { min-width: 0; color: var(--app-text-muted); font-size: var(--app-font-size-xs); line-height: 1.4; overflow-wrap: anywhere; }
  `,
  template: `
    <section class="card">
      <h3>{{ 'tradeBot.signals.historyTitle' | translateContent }}</h3>
      @if (newCount() > 0) {
        <app-alert variant="info" message="tradeBot.signals.newBanner" actionLabel="tradeBot.signals.newAction" (action)="showNew.emit()"></app-alert>
      }
      <app-table [config]="config()" [rows]="rows()" [loading]="loading()" [error]="error()" [page]="page()" [clickableRows]="true" (rowClick)="pick.emit($event)" (pageChange)="pageChange.emit($event)" (retry)="retry.emit()">
        <ng-template appTableCell="grade" let-row>
          @if (row.grade; as grade) {
            <span class="grade">
              <app-badge [label]="'tradeBot.signals.grade.' + grade.level" variant="info" size="sm"></app-badge>
              <span class="grade__comment">{{ grade.comment }}</span>
            </span>
          }
        </ng-template>
      </app-table>
    </section>
  `,
})
export class SignalHistoryComponent {
  private readonly i18n = inject(I18nService);
  readonly rows = input.required<readonly Signal[]>();
  readonly page = input.required<TablePage>();
  readonly loading = input(false);
  readonly error = input<string | null>(null);
  readonly newCount = input(0);
  readonly isNew = input<(id: string) => boolean>(() => false);
  readonly pick = output<Signal>();
  readonly pageChange = output<TablePage>();
  readonly showNew = output<void>();
  readonly retry = output<void>();
  protected readonly config = computed<TableConfig<Signal>>(() => ({ ...buildSignalsTableConfig((k) => this.i18n.t(k)), rowClass: (s) => (this.isNew()(s.id) ? 'is-new' : null) }));
}
