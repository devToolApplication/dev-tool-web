import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { interval } from 'rxjs';
import type { FilterPanelField } from '@shared/ui/layout/filter-panel/filter-panel.component';
import type { TablePage } from '@shared/ui/patterns/table/table-config.model';
import { formatDateTime, formatDuration } from '@shared/utils/date-time';
import { I18nService } from '@core/i18n/i18n.service';
import { interpolate } from '../../utils/interpolate';
import type { AiJob } from '../../models/ai-job/ai-job.model';
import { AI_JOB_STATUS, AI_JOB_STATUS_META, AI_JOB_TYPE } from '../../models/status';
import type { StatusMeta } from '../../models/status';
import { AiJobsListStore } from '../../stores/ai-jobs-list.store';
import { TRADE_BOT_ROUTES } from '../../trade-bot.constants';
import { buildJobsTableConfig, criteriaFromQuery, jobDurationMs, toTargetVm } from './ai-jobs-list.vm';
import type { JobTargetVm } from './ai-jobs-list.vm';

const QUICK_STATUS = ['all', 'RUNNING', 'SUCCEEDED', 'FAILED'] as const;

@Component({
  selector: 'tb-ai-jobs-list-page',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [AiJobsListStore],
  templateUrl: './ai-jobs-list.page.html',
  styleUrl: './ai-jobs-list.page.css',
})
export class AiJobsListPage {
  protected readonly store = inject(AiJobsListStore);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly i18n = inject(I18nService);

  protected readonly config = buildJobsTableConfig();
  protected readonly target = toTargetVm;
  protected readonly query = toSignal(this.route.queryParamMap, { initialValue: this.route.snapshot?.queryParamMap });
  protected readonly criteria = computed(() => criteriaFromQuery(this.query() ?? new URLSearchParams()));
  protected readonly tablePage = computed<TablePage>(() => this.store.page());
  /** Mốc thời gian để thời lượng của job đang chạy tự chạy. */
  protected readonly now = signal(Date.now());

  protected readonly filters: FilterPanelField[] = [
    { key: 'type', label: 'tradeBot.aiJobs.filter.type', type: 'select', placeholder: 'tradeBot.common.all', options: [{ label: 'tradeBot.common.all', value: null }, ...AI_JOB_TYPE.map((t) => ({ label: `tradeBot.aiJob.type.${t}`, value: t }))] },
    { key: 'status', label: 'tradeBot.aiJobs.filter.status', type: 'select', placeholder: 'tradeBot.common.all', options: [{ label: 'tradeBot.common.all', value: null }, ...AI_JOB_STATUS.map((s) => ({ label: `tradeBot.aiJobStatus.${s}`, value: s }))] },
    { key: 'days', label: 'tradeBot.aiJobs.filter.days', type: 'select', placeholder: 'tradeBot.common.all', options: [{ label: 'tradeBot.common.all', value: null }, ...['1', '7', '30'].map((d) => ({ label: `tradeBot.aiJobs.days.${d}`, value: d }))] },
  ];
  protected readonly quickFilters = QUICK_STATUS.map((s) => ({ id: s, label: `tradeBot.aiJobs.quick.${s}` }));
  protected readonly quickValue = computed(() => this.criteria().status ?? 'all');
  protected readonly initialFilterValues = { type: null, status: null, days: null };
  protected readonly filterValues = computed(() => {
    const c = this.criteria();
    return { type: c.type ?? null, status: c.status ?? null, days: c.days === null || c.days === undefined ? null : String(c.days) };
  });

  constructor() {
    const destroyRef = inject(DestroyRef);
    this.route.queryParamMap.pipe(takeUntilDestroyed(destroyRef)).subscribe((q) => this.store.loadPage(criteriaFromQuery(q)));
    interval(1000).pipe(takeUntilDestroyed(destroyRef)).subscribe(() => this.store.rows().some((j) => !j.finishedAt && j.startedAt) && this.now.set(Date.now()));
  }

  protected onQuick(id: string): void {
    this.navigate({ status: id === 'all' ? null : id, page: null });
  }

  protected targetText(t: JobTargetVm): string {
    return t.key ? interpolate(this.i18n.t(t.key), t.params) : t.text;
  }

  protected meta(j: AiJob): StatusMeta {
    return AI_JOB_STATUS_META[j.status];
  }

  protected started(j: AiJob): string {
    return formatDateTime(j.startedAt);
  }

  protected duration(j: AiJob): string {
    return formatDuration(jobDurationMs(j, this.now()));
  }

  protected onFilters(v: Record<string, unknown>): void {
    this.navigate({ type: (v['type'] as string) || null, status: (v['status'] as string) || null, days: (v['days'] as string) || null, page: null });
  }

  protected onReset(): void {
    this.navigate({ type: null, status: null, days: null, page: null });
  }

  protected onPage(p: TablePage): void {
    this.navigate({ page: p.page > 0 ? String(p.page) : null });
  }

  protected open(j: AiJob): void {
    void this.router.navigateByUrl(TRADE_BOT_ROUTES.aiJob(j.id));
  }

  protected reload(): void {
    this.store.loadPage(this.criteria());
  }

  private navigate(params: Record<string, string | null>): void {
    void this.router.navigate([], { relativeTo: this.route, queryParams: params, queryParamsHandling: 'merge' });
  }
}

