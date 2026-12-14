import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { PermissionService } from '@core/auth/permission.service';
import { I18nService } from '@core/i18n/i18n.service';
import type { FilterPanelField } from '@shared/ui/layout/filter-panel/filter-panel.component';
import { ConfirmDialogService } from '@shared/ui/overlay/confirm-dialog/confirm-dialog.service';
import type { TablePage } from '@shared/ui/patterns/table/table-config.model';
import { interpolate } from '../../utils/interpolate';
import { JOB_SCHEDULER_ROUTES } from '../../job-scheduler.constants';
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
    return buildServiceTargetsTableConfig();
  });
  protected readonly filters: FilterPanelField[] = [
    { key: 'keyword', label: 'jobScheduler.services.filter.keyword', type: 'text', placeholder: 'jobScheduler.services.filter.keywordPlaceholder' },
    {
      key: 'enabled',
      label: 'jobScheduler.services.filter.status',
      type: 'select',
      placeholder: 'jobScheduler.common.all',
      options: [
        { label: 'jobScheduler.common.all', value: null },
        { label: 'jobScheduler.services.status.enabled', value: true },
        { label: 'jobScheduler.services.status.disabled', value: false },
      ],
    },
  ];
  protected readonly initialFilterValues = { keyword: '', enabled: null };
  protected readonly filterValues = computed(() => ({ keyword: this.criteria().keyword ?? '', enabled: this.criteria().enabled ?? null }));
  protected readonly breadcrumb = [{ label: 'jobScheduler.nav.module', routerLink: JOB_SCHEDULER_ROUTES.root }, { label: 'jobScheduler.nav.services' }];

  constructor() {
    this.store.load(this.criteria());
  }

  protected connectionLabel(result: ServiceCheckResult): string {
    if (result.ok) return this.i18n.t('jobScheduler.services.conn.ok');
    if (result.status !== null) return interpolate(this.i18n.t('jobScheduler.services.conn.httpError'), { status: result.status });
    return this.i18n.t('jobScheduler.services.conn.failed');
  }

  protected onFilters(v: Record<string, unknown>): void {
    const enabled = v['enabled'];
    this.apply({ ...this.criteria(), keyword: ((v['keyword'] as string) ?? '').trim() || null, enabled: typeof enabled === 'boolean' ? enabled : null, page: 0 });
  }

  protected onReset(): void {
    this.apply({ ...this.criteria(), keyword: null, enabled: null, page: 0 });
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

  private apply(c: ServiceTargetSearchCriteria): void {
    this.criteria.set(c);
    void this.router.navigate([], { relativeTo: this.route, queryParams: criteriaToQuery(c), queryParamsHandling: 'merge', replaceUrl: true });
    this.store.load(c);
  }
}
