import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { BreakpointObserver } from '@angular/cdk/layout';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { map } from 'rxjs';
import { PermissionService } from '@core/auth/permission.service';
import type { FilterPanelField } from '@shared/ui/layout/filter-panel/filter-panel.component';
import { RULE_STATUS } from '../../models/rule/rule.model';
import type { RuleStatus } from '../../models/rule/rule.model';
import { RulesStore } from '../../stores/rules.store';
import { TRADE_BOT_ROUTES } from '../../trade-bot.constants';

@Component({
  selector: 'tb-rules-page',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [RulesStore],
  templateUrl: './rules.page.html',
  styleUrl: './rules.page.css',
})
export class RulesPage {
  protected readonly store = inject(RulesStore);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly permissions = inject(PermissionService);
  protected readonly narrow = toSignal(inject(BreakpointObserver).observe('(max-width: 1279.98px)').pipe(map((s) => s.matches)), { initialValue: false });
  protected readonly canWrite = computed(() => this.permissions.has('TRADE_BOT_CONFIG_WRITE'));
  protected readonly code = toSignal(this.route.paramMap.pipe(map((p) => p.get('code'))), { initialValue: null });
  protected readonly aiOpen = signal(false);
  protected readonly viewOptions = [
    { label: 'tradeBot.rules.viewRule', value: 'rule' },
    { label: 'tradeBot.rules.viewCatalog', value: 'catalog' },
  ];
  protected readonly filters: FilterPanelField[] = [
    { key: 'q', label: 'tradeBot.rules.filter.q', type: 'text', placeholder: 'tradeBot.rules.filter.qPlaceholder' },
    { key: 'status', label: 'tradeBot.rules.filter.status', type: 'select', placeholder: 'tradeBot.common.all', options: [{ label: 'tradeBot.common.all', value: null }, ...RULE_STATUS.map((s) => ({ label: `tradeBot.rules.status.${s}`, value: s }))] },
  ];
  protected readonly initialFilterValues = { q: '', status: null };
  protected readonly filterValues = computed(() => ({ q: this.store.q(), status: this.store.status() }));
  protected readonly breadcrumb = computed(() => [{ label: 'tradeBot.nav.rules', routerLink: TRADE_BOT_ROUTES.rules }, ...(this.code() ? [{ label: this.code() as string }] : [])]);
  /** Dưới 1280: danh sách và chi tiết là hai trang riêng. */
  protected readonly showList = computed(() => !this.narrow() || !this.code());
  protected readonly showDetail = computed(() => !!this.code() || !this.narrow());

  constructor() {
    this.store.load();
    this.route.paramMap.pipe(takeUntilDestroyed(inject(DestroyRef))).subscribe((p) => this.store.select(p.get('code')));
  }

  protected open(code: string): void {
    void this.router.navigateByUrl(TRADE_BOT_ROUTES.rule(code));
  }

  protected back(): void {
    void this.router.navigateByUrl(TRADE_BOT_ROUTES.rules);
  }

  protected openPreview(code: string): void {
    void this.router.navigateByUrl(TRADE_BOT_ROUTES.rulePreview(code));
  }

  protected onFilters(v: Record<string, unknown>): void {
    const q = (v['q'] as string) ?? '';
    const status = (v['status'] as RuleStatus | null) || null;
    if (q !== this.store.q()) this.store.setQuery(q);
    if (status !== this.store.status()) this.store.setStatus(status);
  }

  protected onReset(): void {
    this.store.q.set('');
    this.store.setStatus(null);
  }

  protected setView(v: unknown): void {
    this.store.setView(v === 'catalog' ? 'catalog' : 'rule');
  }
}
