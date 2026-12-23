import { DOCUMENT } from '@angular/common';
import { BreakpointObserver } from '@angular/cdk/layout';
import { ChangeDetectionStrategy, Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { map } from 'rxjs';
import { PermissionService } from '@core/auth/permission.service';
import type { FilterPanelField } from '@shared/ui/layout/filter-panel/filter-panel.component';
import type { QuickFilter } from '@shared/ui/layout/quick-filters/quick-filters.component';
import type { TablePage } from '@shared/ui/patterns/table/table-config.model';
import type { Thread } from '../../models/thread/thread.model';
import { DiscussionsStore } from '../../stores/discussions.store';
import { STATUS_FILTERS, criteriaFromQuery } from './discussions.vm';

@Component({
  selector: 'tb-discussions-page',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [DiscussionsStore],
  templateUrl: './discussions.page.html',
  styleUrl: './discussions.page.css',
})
export class DiscussionsPage {
  protected readonly store = inject(DiscussionsStore);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly doc = inject(DOCUMENT);
  private readonly permissions = inject(PermissionService);

  protected readonly canOperate = computed(() => this.permissions.has('TRADE_BOT_RUNTIME_OPERATE'));
  protected readonly isMobile = toSignal(inject(BreakpointObserver).observe('(max-width: 767.98px)').pipe(map((s) => s.matches)), { initialValue: false });
  protected readonly query = toSignal(this.route.queryParamMap, { initialValue: this.route.snapshot?.queryParamMap });
  protected readonly criteria = computed(() => criteriaFromQuery(this.query() ?? new URLSearchParams()));
  protected readonly tablePage = computed<TablePage>(() => this.store.page());

  protected readonly filters: FilterPanelField[] = [
    { key: 'setupCode', label: 'tradeBot.discussions.filter.setup', type: 'text', placeholder: 'tradeBot.discussions.filter.setupPlaceholder' },
    { key: 'runId', label: 'tradeBot.discussions.filter.run', type: 'text', placeholder: 'tradeBot.discussions.filter.runPlaceholder' },
    { key: 'days', label: 'tradeBot.discussions.filter.days', type: 'select', placeholder: 'tradeBot.common.all', options: [{ label: 'tradeBot.common.all', value: null }, ...['7', '30', '90'].map((d) => ({ label: `tradeBot.discussions.days.${d}`, value: d }))] },
  ];
  protected readonly initialFilterValues = { setupCode: '', runId: '', days: null };
  protected readonly filterValues = computed(() => {
    const c = this.criteria();
    return { setupCode: c.setupCode ?? '', runId: c.runId ?? '', days: c.days === null ? null : String(c.days) };
  });

  /** Chip trạng thái: số đếm lấy từ `counts` của server (không phụ thuộc trang). */
  protected readonly chips = computed<QuickFilter[]>(() => {
    const c = this.store.counts();
    return STATUS_FILTERS.map((s) => ({ id: s.value, label: s.labelKey, count: c ? s.value.split(',').reduce((n, k) => n + (c[k as keyof typeof c] ?? 0), 0) : null }));
  });
  protected readonly filtersOpen = signal(false);

  protected readonly threadId = computed(() => this.query()?.get('thread') ?? null);
  /** Desktop luôn có một luồng ở khung bên phải (mặc định luồng đầu); mobile chỉ mở khi có ?thread=. */
  protected readonly opened = computed(() => {
    const picked = this.store.threadById(this.threadId());
    return this.isMobile() ? picked : (picked ?? this.store.groups()[0]?.threads[0] ?? null);
  });
  protected readonly resolving = signal<Thread | null>(null);
  private trigger: HTMLElement | null = null;

  constructor() {
    this.route.queryParamMap.pipe(takeUntilDestroyed()).subscribe((q) => this.store.loadPage(criteriaFromQuery(q)));
    effect(() => {
      const id = this.threadId();
      if (id) untracked(() => this.store.ensureThread(id));
    });
  }

  protected setStatus(value: string): void {
    this.navigate({ status: value === STATUS_FILTERS[0].value ? null : value, page: null });
  }

  protected onFilters(v: Record<string, unknown>): void {
    this.navigate({ setupCode: (v['setupCode'] as string) || null, runId: (v['runId'] as string) || null, days: (v['days'] as string) || null, page: null });
  }

  protected onReset(): void {
    this.navigate({ setupCode: null, runId: null, days: null, page: null });
  }

  protected onPage(page: number): void {
    this.navigate({ page: page > 0 ? String(page) : null });
  }

  protected open(t: Thread): void {
    if (this.isMobile()) this.trigger = this.doc.activeElement instanceof HTMLElement ? this.doc.activeElement : null;
    this.navigate({ thread: t.id });
  }

  protected close(): void {
    this.navigate({ thread: null });
    const el = this.trigger;
    this.trigger = null;
    queueMicrotask(() => el?.focus());
  }

  protected reply(id: string, body: string): void {
    this.store.reply(id, body).subscribe();
  }

  protected confirmResolve(conclusion: string): void {
    const t = this.resolving();
    if (t) this.store.resolve(t.id, conclusion).subscribe((ok) => ok && this.resolving.set(null));
  }

  protected reload(): void {
    this.store.reload();
  }

  private navigate(params: Record<string, string | null>): void {
    void this.router.navigate([], { relativeTo: this.route, queryParams: params, queryParamsHandling: 'merge' });
  }
}
