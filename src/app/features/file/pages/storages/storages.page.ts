import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { PermissionService } from '@core/auth/permission.service';
import { I18nService } from '@core/i18n/i18n.service';
import { ToastService } from '@core/notifications/toast.service';
import { ConfirmDialogService } from '@shared/ui/overlay/confirm-dialog/confirm-dialog.service';
import type { TableConfig, TablePage } from '@shared/ui/patterns/table/table-config.model';
import { SecretApiService } from '../../api/secret-api.service';
import { FILE_LOOKUP_SIZE, FILE_PAGE_SIZE, FILE_ROUTES } from '../../file.constants';
import type { Secret } from '../../models/secret.model';
import type { Storage } from '../../models/storage.model';
import { StoragesStore } from '../../stores/storages.store';
import { fileErrorMessage } from '../../file-error';

@Component({
  selector: 'fl-storages-page',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [StoragesStore],
  templateUrl: './storages.page.html',
  styleUrl: './storages.page.css',
})
export class StoragesPage {
  protected readonly store = inject(StoragesStore);
  private readonly i18n = inject(I18nService);
  private readonly confirm = inject(ConfirmDialogService);
  private readonly secretApi = inject(SecretApiService);
  private readonly toast = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly canWrite = inject(PermissionService).has('FILE_WRITE');
  /** `undefined`: ngăn đóng; `null`: thêm mới; có giá trị: xem hoặc sửa. */
  protected readonly selected = signal<Storage | null | undefined>(undefined);
  protected readonly secrets = signal<readonly Secret[] | null>(null);
  protected readonly breadcrumb = [
    { label: 'file.nav.module', routerLink: FILE_ROUTES.root },
    { label: 'file.nav.storages' },
  ];
  protected readonly config = computed<TableConfig<Storage>>(() => {
    this.i18n.language();
    return {
      rowKey: (row) => row.id,
      mobileLayout: 'cards',
      emptyTitle: 'file.storages.empty',
      columns: [
        {
          key: 'name',
          header: 'file.storages.field.name',
          type: 'custom',
          customTemplateKey: 'name',
          mobilePriority: 1,
        },
        {
          key: 'type',
          header: 'file.storages.col.type',
          type: 'text',
          value: (row) => row.storageType,
          width: '110px',
          hideBelow: 'md',
        },
        {
          key: 'description',
          header: 'file.description',
          type: 'text',
          value: (row) => row.description ?? '—',
          mobilePriority: 2,
        },
        {
          key: 'status',
          header: 'file.status.label',
          type: 'custom',
          customTemplateKey: 'status',
          width: '130px',
          mobilePriority: 3,
        },
        ...(this.canWrite
          ? [
              {
                key: 'actions',
                header: 'file.files.col.actions',
                type: 'custom' as const,
                customTemplateKey: 'actions',
                width: '90px',
                align: 'end' as const,
              },
            ]
          : []),
      ],
    };
  });

  constructor() {
    this.store.load({ page: 0, size: FILE_PAGE_SIZE });
    if (this.canWrite) {
      this.loadSecrets();
    }
  }

  protected onPage(page: TablePage): void {
    this.store.load({ page: page.page, size: page.size });
  }

  protected onSaved(): void {
    this.selected.set(undefined);
    this.store.load();
  }

  protected async onDelete(storage: Storage): Promise<void> {
    const ok = await this.confirm.confirm({
      title: 'file.storages.deleteConfirm.title',
      message: this.i18n.t('file.storages.deleteConfirm.message').replace('{name}', storage.name),
      confirmText: 'file.files.delete',
      cancelText: 'file.keep',
      variant: 'danger',
    });
    if (ok) {
      await this.store.remove(storage.id);
    }
  }

  private loadSecrets(): void {
    this.secretApi
      .search({ page: 0, size: FILE_LOOKUP_SIZE })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (page) => this.secrets.set(page.items),
        error: (error: unknown) =>
          this.toast.error(
            fileErrorMessage(error, (key) => this.i18n.t(key)) ??
              this.i18n.t('file.secrets.loadFailed'),
          ),
      });
  }
}
