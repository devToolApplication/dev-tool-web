import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { PermissionService } from '@core/auth/permission.service';
import { I18nService } from '@core/i18n/i18n.service';
import type { FilterPanelField } from '@shared/ui/layout/filter-panel/filter-panel.component';
import type { QuickFilter } from '@shared/ui/layout/quick-filters/quick-filters.component';
import { ConfirmDialogService } from '@shared/ui/overlay/confirm-dialog/confirm-dialog.service';
import type { TablePage } from '@shared/ui/patterns/table/table-config.model';
import { interpolate } from '../../utils/interpolate';
import type { ServiceCheckResult, ServiceTargetRow, ServiceTargetSearchCriteria } from '../../models/service-target.model';
import { ServiceTargetsStore } from '../../stores/service-targets.store';
import { buildServiceTargetsTableConfig, connectionVariant, criteriaFromQuery, criteriaToQuery } from './service-targets.vm';

@Component({
  selector: 'js-service-targets-page',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [ServiceTargetsStore],
  templateUrl: './service-targets.page.html',
  styleUrl: './service-targets.page.css',
})
export class ServiceTargetsPage {
  protected readonly store = inject(ServiceTargetsStore);
  private readonly i18n = inject(I18nService);
  private readonly permissions = inject(PermissionService);
  private readonly confirm = inject(ConfirmDialogService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  /** VIEWER: chỉ xem. OPERATOR: thêm Kiểm tra. ADMIN: thêm, sửa, xóa. */
  protected readonly canWrite = computed(() => this.permissions.has('JOB_SCHEDULER_WRITE'));
  protected readonly canRun = computed(() => this.permissions.has('JOB_SCHEDULER_RUN'));
  /** Mã service đang mở trong form (Task 11); `null` khi tạo mới, `undefined` khi đóng. */
  protected readonly formCode = signal<string | null | undefined>(undefined);
  protected readonly criteria = signal<ServiceTargetSearchCriteria>(criteriaFromQuery(this.route.snapshot.queryParamMap));
  protected readonly variant = connectionVariant;
  protected readonly config = computed(() => {
    this.i18n.language();
    const checks = this.store.checks();
    const removing = this.store.removing();
    return buildServiceTargetsTableConfig(
      this.canWrite(),
      this.canRun(),
      (code) => checks[code]?.state === 'checking',
      (code) => removing.has(code),
    );
  });
  protected readonly enabledFilters: readonly QuickFilter[] = [
    { id: 'all', label: 'jobScheduler.common.all' },
    { id: 'on', label: 'jobScheduler.services.status.enabled' },
    { id: 'off', label: 'jobScheduler.services.status.disabled' },
  ];
  protected readonly enabledValue = computed(() =>
    this.criteria().enabled === true ? 'on' : this.criteria().enabled === false ? 'off' : 'all',
  );
  protected readonly filters: FilterPanelField[] = [
    { key: 'keyword', label: 'jobScheduler.services.filter.keyword', type: 'text', placeholder: 'jobScheduler.services.filter.keywordPlaceholder' },
  ];
  protected readonly initialFilterValues = { keyword: '' };
  protected readonly filterValues = computed(() => ({ keyword: this.criteria().keyword ?? '' }));
  protected readonly stats = computed(() => [
    { label: 'jobScheduler.services.kpi.total', value: this.store.page().totalElements },
    { label: 'jobScheduler.services.kpi.enabled', value: this.store.enabledCount() },
    { label: 'jobScheduler.services.kpi.issues', value: this.store.issueCount(), tone: this.store.issueCount() > 0 ? 'danger' as const : 'default' as const },
  ]);

  constructor() {
    this.store.load(this.criteria());
  }

  protected connectionLabel(result: ServiceCheckResult): string {
    if (result.ok) return this.i18n.t('jobScheduler.services.conn.ok');
    if (result.status !== null) return interpolate(this.i18n.t('jobScheduler.services.conn.httpError'), { status: result.status });
    return this.i18n.t('jobScheduler.services.conn.failed');
  }

  protected onFilters(v: Record<string, unknown>): void {
    this.apply({ ...this.criteria(), keyword: ((v['keyword'] as string) ?? '').trim() || null, page: 0 });
  }

  protected onReset(): void {
    this.apply({ ...this.criteria(), keyword: null, page: 0 });
  }

  protected onEnabledFilter(value: string): void {
    this.apply({ ...this.criteria(), enabled: value === 'on' ? true : value === 'off' ? false : null, page: 0 });
  }

  protected onPage(p: TablePage): void {
    this.apply({ ...this.criteria(), page: p.page, size: p.size });
  }

  protected openForm(code: string | null): void {
    this.formCode.set(code);
  }

  protected onSaved(): void {
    this.formCode.set(undefined);
    this.store.load();
  }

  protected async onDelete(row: ServiceTargetRow): Promise<void> {
    const ok = await this.confirm.confirm({
      title: 'jobScheduler.services.deleteConfirm.title',
      message: interpolate(this.i18n.t('jobScheduler.services.deleteConfirm.message'), { name: row.name }),
      confirmText: 'jobScheduler.services.delete',
      variant: 'danger',
    });
    if (ok) await this.store.remove(row.code);
  }

  protected onRowAction(event: { id: string; row: ServiceTargetRow }): void {
    if (event.id === 'check' && this.canRun()) this.store.check(event.row.code);
    if (event.id === 'edit' && this.canWrite()) this.openForm(event.row.code);
    if (event.id === 'delete' && this.canWrite()) void this.onDelete(event.row);
  }

  private apply(c: ServiceTargetSearchCriteria): void {
    this.criteria.set(c);
    void this.router.navigate([], { relativeTo: this.route, queryParams: criteriaToQuery(c), queryParamsHandling: 'merge', replaceUrl: true });
    this.store.load(c);
  }
}
