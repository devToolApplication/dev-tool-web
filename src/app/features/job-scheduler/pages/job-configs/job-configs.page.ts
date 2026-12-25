import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { PermissionService } from '@core/auth/permission.service';
import { I18nService } from '@core/i18n/i18n.service';
import type { FilterPanelField } from '@shared/ui/layout/filter-panel/filter-panel.component';
import type { QuickFilter } from '@shared/ui/layout/quick-filters/quick-filters.component';
import { ConfirmDialogService } from '@shared/ui/overlay/confirm-dialog/confirm-dialog.service';
import type { TablePage } from '@shared/ui/patterns/table/table-config.model';
import { formatDateTime } from '@shared/utils/date-time';
import { interpolate } from '../../utils/interpolate';
import type {
  JobConfigRow,
  JobConfigSearchCriteria,
  JobRunStatus,
} from '../../models/job-config.model';
import { JobConfigsStore } from '../../stores/job-configs.store';
import { buildJobConfigsTableConfig, criteriaFromQuery, criteriaToQuery, enabledFilterValue } from './job-configs.vm';

@Component({
  selector: 'js-job-configs-page',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [JobConfigsStore],
  templateUrl: './job-configs.page.html',
  styleUrl: './job-configs.page.css',
})
export class JobConfigsPage {
  protected readonly store = inject(JobConfigsStore);
  private readonly i18n = inject(I18nService);
  private readonly permissions = inject(PermissionService);
  private readonly confirm = inject(ConfirmDialogService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  protected readonly canWrite = computed(() => this.permissions.has('JOB_SCHEDULER_WRITE'));
  protected readonly canRun = computed(() => this.permissions.has('JOB_SCHEDULER_RUN'));
  protected readonly formCode = signal<string | null | undefined>(undefined);
  protected readonly historyCode = signal<string | null>(null);
  protected readonly criteria = signal(criteriaFromQuery(this.route.snapshot.queryParamMap));
  protected readonly config = computed(() => {
    this.i18n.language();
    return buildJobConfigsTableConfig(
      this.canWrite(),
      this.canRun(),
      (code) => this.store.pending().has(code),
    );
  });
  protected readonly enabledFilters: readonly QuickFilter[] = [
    { id: 'all', label: 'jobScheduler.common.all' },
    { id: 'on', label: 'jobScheduler.jobs.status.enabled' },
    { id: 'off', label: 'jobScheduler.jobs.status.disabled' },
  ];
  protected readonly enabledValue = computed(() => enabledFilterValue(this.criteria().enabled));
  protected readonly dateTime = formatDateTime;
  protected readonly filters: FilterPanelField[] = [
    {
      key: 'keyword',
      label: 'jobScheduler.jobs.filter.keyword',
      type: 'text',
      placeholder: 'jobScheduler.jobs.filter.keywordPlaceholder',
    },
    {
      key: 'lastStatus',
      label: 'jobScheduler.jobs.filter.lastStatus',
      type: 'select',
      placeholder: 'jobScheduler.common.all',
      options: [
        { label: 'jobScheduler.common.all', value: null },
        { label: 'jobScheduler.jobs.status.SUCCESS', value: 'SUCCESS' },
        { label: 'jobScheduler.jobs.status.FAILED', value: 'FAILED' },
        { label: 'jobScheduler.jobs.status.SKIPPED', value: 'SKIPPED' },
      ],
    },
  ];
  protected readonly initialFilterValues = { keyword: '', lastStatus: null };
  protected readonly filterValues = computed(() => ({
    keyword: this.criteria().keyword ?? '',
    lastStatus: this.criteria().lastStatus ?? null,
  }));

  constructor() {
    this.store.load(this.criteria());
  }

  protected statusLabel(status: JobRunStatus | null): string {
    return status ? `jobScheduler.jobs.status.${status}` : 'jobScheduler.jobs.status.none';
  }

  protected applyFilters(values: Record<string, unknown>): void {
    const rawStatus = values['lastStatus'];
    const lastStatus =
      rawStatus === 'SUCCESS' || rawStatus === 'FAILED' || rawStatus === 'SKIPPED'
        ? rawStatus
        : null;
    this.apply({
      ...this.criteria(),
      keyword: String(values['keyword'] ?? '').trim() || null,
      lastStatus,
      page: 0,
    });
  }

  protected resetFilters(): void {
    this.apply({ ...this.criteria(), keyword: null, lastStatus: null, page: 0 });
  }

  protected onPage(page: TablePage): void {
    this.apply({ ...this.criteria(), page: page.page, size: page.size });
  }
  protected onEnabledFilter(value: string): void {
    this.apply({ ...this.criteria(), enabled: value === 'on' ? true : value === 'off' ? false : null, page: 0 });
  }
  protected openForm(code: string | null): void {
    this.formCode.set(code);
  }
  protected onSaved(): void {
    this.formCode.set(undefined);
    this.store.load();
  }

  protected async run(row: JobConfigRow): Promise<void> {
    const confirmed = await this.confirm.confirm({
      title: 'jobScheduler.jobs.confirm.runTitle',
      message: interpolate(this.i18n.t('jobScheduler.jobs.confirm.runMessage'), { name: row.name }),
      confirmText: 'jobScheduler.jobs.run',
      variant: 'warning',
    });
    if (confirmed) this.store.run(row.code);
  }

  protected async remove(row: JobConfigRow): Promise<void> {
    const confirmed = await this.confirm.confirm({
      title: 'jobScheduler.jobs.confirm.deleteTitle',
      message: interpolate(this.i18n.t('jobScheduler.jobs.confirm.deleteMessage'), {
        name: row.name,
      }),
      confirmText: 'jobScheduler.jobs.delete',
      variant: 'danger',
    });
    if (confirmed) await this.store.remove(row.code);
  }

  protected onRowAction(event: { id: string; row: JobConfigRow }): void {
    if (event.id === 'run') void this.run(event.row);
    if (event.id === 'toggle' && this.canRun()) this.store.toggle(event.row);
    if (event.id === 'history') this.historyCode.set(event.row.code);
    if (event.id === 'edit' && this.canWrite()) this.openForm(event.row.code);
    if (event.id === 'delete' && this.canWrite()) void this.remove(event.row);
  }

  private apply(
    criteria: JobConfigSearchCriteria & { readonly page: number; readonly size: number },
  ): void {
    this.criteria.set(criteria);
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: criteriaToQuery(criteria),
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
    this.store.load(criteria);
  }
}
