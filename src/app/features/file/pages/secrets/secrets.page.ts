import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { I18nService } from '@core/i18n/i18n.service';
import { ConfirmDialogService } from '@shared/ui/overlay/confirm-dialog/confirm-dialog.service';
import type { TableConfig, TablePage } from '@shared/ui/patterns/table/table-config.model';
import { FILE_PAGE_SIZE, FILE_ROUTES } from '../../file.constants';
import type { Secret } from '../../models/secret.model';
import { SecretsStore } from '../../stores/secrets.store';

@Component({
  selector: 'fl-secrets-page',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [SecretsStore],
  templateUrl: './secrets.page.html',
  styleUrl: './secrets.page.css',
})
export class SecretsPage {
  protected readonly store = inject(SecretsStore);
  private readonly i18n = inject(I18nService);
  private readonly confirm = inject(ConfirmDialogService);

  protected readonly selected = signal<Secret | null | undefined>(undefined);
  protected readonly breadcrumb = [
    { label: 'file.nav.module', routerLink: FILE_ROUTES.root },
    { label: 'file.nav.secrets' },
  ];
  protected readonly config = computed<TableConfig<Secret>>(() => {
    this.i18n.language();
    return {
      rowKey: (row) => row.id,
      mobileLayout: 'cards',
      emptyTitle: 'file.secrets.empty',
      columns: [
        {
          key: 'name',
          header: 'file.secrets.field.name',
          type: 'text',
          value: (row) => row.name,
          mobilePriority: 1,
        },
        {
          key: 'category',
          header: 'file.secrets.field.category',
          type: 'text',
          value: (row) => row.category,
          hideBelow: 'md',
        },
        {
          key: 'code',
          header: 'file.secrets.field.code',
          type: 'text',
          value: (row) => row.code,
          mono: true,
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
        {
          key: 'actions',
          header: 'file.files.col.actions',
          type: 'custom',
          customTemplateKey: 'actions',
          width: '90px',
          align: 'end',
        },
      ],
    };
  });

  constructor() {
    this.store.load({ page: 0, size: FILE_PAGE_SIZE });
  }

  protected onPage(page: TablePage): void {
    this.store.load({ page: page.page, size: page.size });
  }

  protected onSaved(): void {
    this.selected.set(undefined);
    this.store.load();
  }

  protected async onDelete(secret: Secret): Promise<void> {
    const ok = await this.confirm.confirm({
      title: 'file.secrets.deleteConfirm.title',
      message: this.i18n.t('file.secrets.deleteConfirm.message').replace('{name}', secret.name),
      confirmText: 'file.files.delete',
      cancelText: 'file.keep',
      variant: 'danger',
    });
    if (ok) {
      await this.store.remove(secret.id);
    }
  }
}
