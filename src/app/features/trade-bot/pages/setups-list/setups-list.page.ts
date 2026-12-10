import { ChangeDetectionStrategy, Component, DestroyRef, computed, effect, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { map } from 'rxjs';
import { I18nService } from '@core/i18n/i18n.service';
import { PermissionService } from '@core/auth/permission.service';
import { CommandSearchService } from '../../../../app-shell/navigation/command-search.service';
import type { FilterPanelField } from '@shared/ui/layout/filter-panel/filter-panel.component';
import type { TablePage, TableSort } from '@shared/ui/patterns/table/table-config.model';
import { SetupsApiService } from '../../api/setups-api.service';
import type { SetupRow, SetupSearchCriteria } from '../../models/setup/setup.model';
import { SETUP_STATUS } from '../../models/status';
import type { SetupStatus } from '../../models/status';
import { AwaitingThreadsService } from '../../stores/awaiting-threads.service';
import { SetupsStore } from '../../stores/setups.store';
import { TRADE_BOT_ROUTES } from '../../trade-bot.constants';
import { buildSetupsTableConfig, toDeltaVm } from './setups-list.vm';
import { formatR } from '@shared/utils/number-format';
import { MAX_DRAWDOWN_THRESHOLD } from './setups-list.vm';

const DEFAULT_SIZE = 10;

export function criteriaFromQuery(q: { get(k: string): string | null }): SetupSearchCriteria {
  const status = q.get('status');
  const verdict = q.get('verdict');
  const side = q.get('side');
  const page = Number(q.get('page'));
  return {
    status: SETUP_STATUS.includes(status as SetupStatus) ? (status as SetupStatus) : null,
    verdict: verdict === 'PASS' || verdict === 'FAIL' ? verdict : null,
    side: side === 'BUY' || side === 'SELL' ? side : null,
    awaitingAi: q.get('awaitingAi') === 'true' ? true : null,
    q: q.get('q') || null,
    sort: q.get('sort') || null,
    page: Number.isInteger(page) && page > 0 ? page : 0,
    size: DEFAULT_SIZE,
  };
}

@Component({
  selector: 'tb-setups-list-page',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [SetupsStore],
  templateUrl: './setups-list.page.html',
  styleUrl: './setups-list.page.css',
})
export class SetupsListPage {
  protected readonly store = inject(SetupsStore);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly i18n = inject(I18nService);
  private readonly permissions = inject(PermissionService);
  protected readonly canWrite = computed(() => this.permissions.has('TRADE_BOT_CONFIG_WRITE'));
  protected readonly exploreOpen = signal(false);

  protected readonly config = buildSetupsTableConfig();
  protected readonly routes = TRADE_BOT_ROUTES;
  protected readonly toDeltaVm = toDeltaVm;
  protected readonly formatR = formatR;
  protected readonly threshold = MAX_DRAWDOWN_THRESHOLD;

  protected readonly criteria = toSignal(this.route.queryParamMap.pipe(map((q) => criteriaFromQuery(q))), { initialValue: criteriaFromQuery(new URLSearchParams()) });

  protected readonly filters: FilterPanelField[] = [
    { key: 'q', label: 'tradeBot.setups.filter.q', type: 'text', placeholder: 'tradeBot.setups.filter.qPlaceholder' },
    { key: 'status', label: 'tradeBot.setups.filter.status', type: 'select', placeholder: 'tradeBot.common.all', options: [{ label: 'tradeBot.common.all', value: null }, ...SETUP_STATUS.map((s) => ({ label: `tradeBot.setupStatus.${s}`, value: s }))] },
    { key: 'verdict', label: 'tradeBot.setups.filter.verdict', type: 'select', placeholder: 'tradeBot.common.all', options: [{ label: 'tradeBot.common.all', value: null }, { label: 'tradeBot.verdict.pass', value: 'PASS' }, { label: 'tradeBot.verdict.fail', value: 'FAIL' }] },
    { key: 'side', label: 'tradeBot.setups.filter.side', type: 'select', placeholder: 'tradeBot.common.all', options: [{ label: 'tradeBot.common.all', value: null }, { label: 'tradeBot.side.BUY', value: 'BUY' }, { label: 'tradeBot.side.SELL', value: 'SELL' }] },
    { key: 'awaitingAi', label: 'tradeBot.setups.filter.awaitingAi', type: 'boolean', placeholder: 'tradeBot.common.all' },
  ];

  protected readonly initialFilterValues = { q: '', status: null, verdict: null, side: null, awaitingAi: null };
  protected readonly filterValues = computed(() => {
    const c = this.criteria();
    return { q: c.q ?? '', status: c.status ?? null, verdict: c.verdict ?? null, side: c.side ?? null, awaitingAi: c.awaitingAi ? true : null };
  });
  protected readonly hasFilters = computed(() => {
    const c = this.criteria();
    return !!(c.q || c.status || c.verdict || c.side || c.awaitingAi);
  });
  protected readonly tablePage = computed<TablePage>(() => this.store.page());
  protected readonly sort = computed<TableSort | null>(() => {
    const raw = this.criteria().sort;
    if (!raw) return { key: 'cagrPct', direction: 'desc' };
    const [key, dir] = raw.split(',');
    return { key, direction: dir === 'asc' ? 'asc' : 'desc' };
  });
  protected readonly showEmptyCta = computed(() => this.store.isEmpty() && !this.hasFilters());
  protected readonly awaiting = computed(() => this.store.counts()?.awaitingAiThreads ?? 0);

  constructor() {
    const api = inject(SetupsApiService);
    // Danh sách setup đã có tổng số luồng chờ AI: dùng làm giá trị đầu cho badge menu "Thảo luận".
    const badge = inject(AwaitingThreadsService);
    effect(() => {
      const n = this.store.counts()?.awaitingAiThreads;
      if (typeof n === 'number') badge.set(n);
    });
    inject(CommandSearchService).registerProvider('tradeBot.setups', (q) =>
      api.searchSetups({ q, size: 8 }).pipe(
        map((page) =>
          page.items.map((s) => ({ id: `setup:${s.code}`, label: s.code, group: this.i18n.t('tradeBot.nav.setups'), hint: this.i18n.t(`tradeBot.setupStatus.${s.status}`), route: TRADE_BOT_ROUTES.setup(s.code) })),
        ),
      ),
    );
    this.route.queryParamMap.pipe(takeUntilDestroyed(inject(DestroyRef))).subscribe((q) => this.store.loadPage(criteriaFromQuery(q)));
  }

  protected onFilters(values: Record<string, unknown>): void {
    this.navigate({
      q: (values['q'] as string) || null,
      status: (values['status'] as string) || null,
      verdict: (values['verdict'] as string) || null,
      side: (values['side'] as string) || null,
      awaitingAi: values['awaitingAi'] === true ? 'true' : null,
      page: null,
    });
  }

  protected onExplored(id: string): void {
    this.exploreOpen.set(false);
    void this.router.navigateByUrl(TRADE_BOT_ROUTES.experiment(id));
  }

  protected onReset(): void {
    this.navigate({ q: null, status: null, verdict: null, side: null, awaitingAi: null, page: null });
  }

  protected onPage(p: TablePage): void {
    this.navigate({ page: p.page > 0 ? String(p.page) : null });
  }

  protected onSort(s: TableSort): void {
    this.navigate({ sort: `${s.key},${s.direction}`, page: null });
  }

  protected openSetup(row: SetupRow): void {
    void this.router.navigateByUrl(TRADE_BOT_ROUTES.setup(row.code));
  }

  protected reload(): void {
    this.store.loadPage(this.criteria());
  }

  private navigate(params: Record<string, string | null>): void {
    void this.router.navigate([], { relativeTo: this.route, queryParams: params, queryParamsHandling: 'merge' });
  }
}
