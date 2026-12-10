import { ChangeDetectionStrategy, Component, effect, inject, input, signal } from '@angular/core';
import type { TablePage } from '@shared/ui/patterns/table/table-config.model';
import type { Signal } from '../../../models/signal/signal.model';
import { SignalsStore } from '../../../stores/signals.store';

/** Tab "Tín hiệu" của setup: lịch sử tín hiệu đã lọc theo setup, tự chứa store riêng. */
@Component({
  selector: 'tb-setup-signals-tab',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [SignalsStore],
  template: `
    <tb-signal-history
      [rows]="store.rows()"
      [page]="store.page()"
      [loading]="store.isLoading()"
      [error]="store.error()"
      [newCount]="store.newCount()"
      [isNew]="isNew"
      (pick)="open($event)"
      (pageChange)="goto($event)"
      (showNew)="goto({ page: 0, size: 20, totalElements: 0 })"
      (retry)="load()"
    ></tb-signal-history>
    <tb-signal-chart-drawer [open]="drawer()" [signal]="picked()" (closed)="drawer.set(false)"></tb-signal-chart-drawer>
  `,
})
export class SetupSignalsTabComponent {
  protected readonly store = inject(SignalsStore);
  readonly setupCode = input.required<string>();
  protected readonly picked = signal<Signal | null>(null);
  protected readonly drawer = signal(false);
  private page = 0;
  protected readonly isNew = (id: string): boolean => this.store.isNew(id);

  constructor() {
    effect(() => {
      this.setupCode();
      this.page = 0;
      this.load();
    });
  }

  protected load(): void {
    this.store.loadHistory({ setupCode: this.setupCode(), page: this.page, size: 20 });
  }

  protected goto(p: TablePage): void {
    this.page = p.page;
    this.load();
  }

  protected open(s: Signal): void {
    this.picked.set(s);
    this.drawer.set(true);
  }
}
