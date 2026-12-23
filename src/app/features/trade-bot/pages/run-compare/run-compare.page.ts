import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { I18nService } from '@core/i18n/i18n.service';
import { CompareStore } from '../../stores/compare.store';
import { TRADE_BOT_ROUTES } from '../../trade-bot.constants';
import { toCompareWinner, toEquityOverlay } from './run-compare.vm';

@Component({
  selector: 'tb-run-compare-page',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [CompareStore],
  templateUrl: './run-compare.page.html',
  styleUrl: './run-compare.page.css',
})
export class RunComparePage {
  protected readonly store = inject(CompareStore);
  private readonly route = inject(ActivatedRoute);
  private readonly i18n = inject(I18nService);
  protected readonly routes = TRADE_BOT_ROUTES;

  protected readonly a = computed(() => this.store.a());
  protected readonly b = computed(() => this.store.b());
  protected readonly equity = computed(() => toEquityOverlay(this.a()?.run ?? null, this.b()?.run ?? null, `A · ${this.a()?.run.runId ?? ''}`, `B · ${this.b()?.run.runId ?? ''}`));
  protected readonly winner = computed(() => toCompareWinner(this.a()?.run ?? null, this.b()?.run ?? null));
  protected readonly conclusion = computed(() => {
    const w = this.winner();
    const run = (w === 'a' ? this.a() : this.b())?.run;
    if (!w || !run) return this.i18n.t('tradeBot.compare.noWinner');
    return this.i18n.t('tradeBot.compare.winner').replace('{side}', w.toUpperCase()).replace('{run}', `v${run.version} · ${run.runId}`);
  });
  protected readonly labelA = computed(() => this.i18n.t('tradeBot.compare.colA'));
  protected readonly labelB = computed(() => this.i18n.t('tradeBot.compare.colB'));
  protected readonly breadcrumb = computed(() => [{ label: 'tradeBot.nav.setups', routerLink: TRADE_BOT_ROUTES.setups }, { label: 'tradeBot.nav.compare' }]);

  constructor() {
    this.route.queryParamMap.pipe(takeUntilDestroyed(inject(DestroyRef))).subscribe((q) => this.store.load(q.get('a'), q.get('b')));
  }
}
