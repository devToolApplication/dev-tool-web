import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { I18nService } from '@core/i18n/i18n.service';
import { PermissionService } from '@core/auth/permission.service';
import type { TablePage } from '@shared/ui/patterns/table/table-config.model';
import type { Experiment } from '../../models/experiment/experiment.model';
import { ExperimentsStore } from '../../stores/experiments.store';
import { TRADE_BOT_ROUTES } from '../../trade-bot.constants';
import { EXPERIMENTS_PAGE_SIZE, budgetPct, buildExperimentsTableConfig } from './experiments-list.vm';

@Component({
  selector: 'tb-experiments-list-page',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [ExperimentsStore],
  templateUrl: './experiments-list.page.html',
  styleUrl: './experiments-list.page.css',
})
export class ExperimentsListPage {
  protected readonly store = inject(ExperimentsStore);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly i18n = inject(I18nService);
  private readonly permissions = inject(PermissionService);
  protected readonly canWrite = computed(() => this.permissions.has('TRADE_BOT_CONFIG_WRITE'));
  protected readonly exploreOpen = signal(false);
  protected readonly pct = budgetPct;
  protected readonly config = computed(() => {
    this.i18n.language();
    return buildExperimentsTableConfig((k) => this.i18n.t(k));
  });
  protected readonly breadcrumb = [{ label: 'tradeBot.nav.setups', routerLink: TRADE_BOT_ROUTES.setups }, { label: 'tradeBot.nav.experiments' }];

  constructor() {
    this.route.queryParamMap.pipe(takeUntilDestroyed(inject(DestroyRef))).subscribe((q) => {
      const page = Number(q.get('page') ?? 0);
      this.store.loadList({ page: Number.isInteger(page) && page > 0 ? page : 0, size: EXPERIMENTS_PAGE_SIZE });
    });
  }

  protected open(e: Experiment): void {
    void this.router.navigateByUrl(TRADE_BOT_ROUTES.experiment(e.id));
  }

  protected openId(id: string): void {
    void this.router.navigateByUrl(TRADE_BOT_ROUTES.experiment(id));
  }

  protected onPage(p: TablePage): void {
    void this.router.navigate([], { relativeTo: this.route, queryParams: { page: p.page || null }, queryParamsHandling: 'merge' });
  }
}
