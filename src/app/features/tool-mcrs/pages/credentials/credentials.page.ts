import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { I18nService } from '@core/i18n/i18n.service';
import type { FilterPanelField } from '@shared/ui/layout/filter-panel/filter-panel.component';
import { ConfirmDialogService } from '@shared/ui/overlay/confirm-dialog/confirm-dialog.service';
import type { TablePage } from '@shared/ui/patterns/table/table-config.model';
import { TOOL_MCRS_ROUTES } from '../../tool-mcrs.constants';
import type { CredentialDetail, CredentialSearchCriteria } from '../../models/credential.model';
import { CredentialsStore } from '../../stores/credentials.store';
import {
  buildCredentialsTableConfig,
  criteriaFromQuery,
  criteriaToQuery,
  formatUpdatedAt,
} from './credentials.vm';

@Component({
  selector: 'tm-credentials-page',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [CredentialsStore],
  templateUrl: './credentials.page.html',
  styleUrl: './credentials.page.css',
})
export class CredentialsPage {
  protected readonly store = inject(CredentialsStore);
  private readonly i18n = inject(I18nService);
  private readonly confirm = inject(ConfirmDialogService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  protected readonly criteria = signal<CredentialSearchCriteria>(
    criteriaFromQuery(this.route.snapshot.queryParamMap),
  );
  /** Tài khoản đang xem chi tiết. */
  protected readonly viewId = signal<string | null>(null);
  /** `undefined`: form đóng; `null`: thêm mới; có giá trị: sửa. */
  protected readonly formDetail = signal<CredentialDetail | null | undefined>(undefined);
  protected readonly config = computed(() => {
    this.i18n.language();
    return buildCredentialsTableConfig();
  });
  protected readonly filters: FilterPanelField[] = [
    { key: 'q', label: 'toolMcrs.credentials.filter.q', type: 'text', placeholder: 'toolMcrs.credentials.filter.qPlaceholder' },
  ];
  protected readonly initialFilterValues = { q: '' };
  protected readonly filterValues = computed(() => ({ q: this.criteria().q ?? '' }));
  protected readonly breadcrumb = [
    { label: 'toolMcrs.nav.module', routerLink: TOOL_MCRS_ROUTES.root },
    { label: 'toolMcrs.nav.credentials' },
  ];

  constructor() {
    this.store.load(this.criteria());
  }

  protected updatedAt(value: Date | null): string {
    return formatUpdatedAt(value, this.i18n.language() === 'vi' ? 'vi-VN' : 'en-US');
  }

  protected onFilters(values: Record<string, unknown>): void {
    this.apply({ ...this.criteria(), q: ((values['q'] as string) ?? '').trim() || null, page: 0 });
  }

  protected onReset(): void {
    this.apply({ ...this.criteria(), q: null, page: 0 });
  }

  protected onPage(page: TablePage): void {
    this.apply({ ...this.criteria(), page: page.page, size: page.size });
  }

  protected openAdd(): void {
    this.viewId.set(null);
    this.formDetail.set(null);
  }

  protected openEdit(detail: CredentialDetail): void {
    this.viewId.set(null);
    this.formDetail.set(detail);
  }

  protected onSaved(): void {
    this.formDetail.set(undefined);
    this.store.load();
  }

  /** Hộp xác nhận nằm dưới drawer nên đóng drawer trước, mở lại nếu người dùng hủy hoặc xóa lỗi. */
  protected async onDelete(detail: CredentialDetail): Promise<void> {
    const name = detail.title || detail.site;
    this.viewId.set(null);
    const ok = await this.confirm.confirm({
      title: 'toolMcrs.credentials.deleteConfirm.title',
      message: this.i18n.t('toolMcrs.credentials.deleteConfirm.message').replace('{name}', name),
      confirmText: 'toolMcrs.credentials.delete',
      variant: 'danger',
    });
    if (!ok || !(await this.store.remove(detail.id))) {
      this.viewId.set(detail.id);
    }
  }

  private apply(criteria: CredentialSearchCriteria): void {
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
