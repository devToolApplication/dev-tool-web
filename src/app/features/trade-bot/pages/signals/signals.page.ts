import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import type { TablePage } from '@shared/ui/patterns/table/table-config.model';
import type { Signal, SignalSearchCriteria } from '../../models/signal/signal.model';
import { SignalsStore } from '../../stores/signals.store';
import { TRADE_BOT_ROUTES } from '../../trade-bot.constants';
import { criteriaFromQuery } from './signals.vm';

@Component({
  selector: 'tb-signals-page',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [SignalsStore],
  templateUrl: './signals.page.html',
  styleUrl: './signals.page.css',
})
export class SignalsPage {
  protected readonly store = inject(SignalsStore);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  protected readonly criteria = signal<SignalSearchCriteria>({});
  protected readonly picked = signal<Signal | null>(null);
  protected readonly drawerOpen = signal(false);
  protected readonly breadcrumb = [{ label: 'tradeBot.nav.setups', routerLink: TRADE_BOT_ROUTES.setups }, { label: 'tradeBot.nav.signals' }];
  protected readonly sideOptions = [{ label: 'tradeBot.signals.all', value: 'ALL' }, { label: 'BUY', value: 'BUY' }, { label: 'SELL', value: 'SELL' }];
  protected readonly statusOptions = [{ label: 'tradeBot.signals.all', value: 'ALL' }, { label: 'tradeBot.signals.open', value: 'PENDING_ENTRY,ENTERED' }, { label: 'TP', value: 'TP' }, { label: 'SL', value: 'SL' }, { label: 'EXPIRED', value: 'EXPIRED' }];
  protected readonly isNew = (id: string): boolean => this.store.isNew(id);
  protected readonly pageInfo = computed(() => this.store.page());

  constructor() {
    this.route.queryParamMap.pipe(takeUntilDestroyed(inject(DestroyRef))).subscribe((q) => {
      const c = criteriaFromQuery(q);
      this.criteria.set(c);
      this.store.loadHistory(c);
    });
    this.store.loadOpen();
    this.store.loadSummary();
  }

  protected setFilter(key: 'side' | 'status', v: unknown): void {
    this.navigate({ [key]: v && v !== 'ALL' ? String(v) : null, page: null });
  }

  protected onPage(p: TablePage): void {
    this.navigate({ page: p.page || null });
  }

  protected showNew(): void {
    this.navigate({ page: null });
    this.store.loadHistory({ ...this.criteria(), page: 0 });
  }

  protected openChart(s: Signal): void {
    this.picked.set(s);
    this.drawerOpen.set(true);
  }

  private navigate(q: Record<string, string | number | null>): void {
    void this.router.navigate([], { relativeTo: this.route, queryParams: q, queryParamsHandling: 'merge' });
  }
}
