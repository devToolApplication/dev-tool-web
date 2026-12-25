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
import type { FilterPanelField } from '@shared/ui/layout/filter-panel/filter-panel.component';
import { ConfirmDialogService } from '@shared/ui/overlay/confirm-dialog/confirm-dialog.service';
import type { TablePage } from '@shared/ui/patterns/table/table-config.model';
import { formatDateTime } from '@shared/utils/date-time';
import { FileApiService } from '../../api/file-api.service';
import { StorageApiService } from '../../api/storage-api.service';
import { FILE_LOOKUP_SIZE, FILE_PAGE_SIZE } from '../../file.constants';
import type { FileSearchCriteria, StoredFile } from '../../models/file.model';
import type { Storage } from '../../models/storage.model';
import { FilesStore } from '../../stores/files.store';
import {
  FILE_KIND_FILTERS,
  buildFilesTableConfig,
  formatBytes,
  mimeOfKind,
} from './files.vm';
import { fileErrorMessage } from '../../file-error';

@Component({
  selector: 'fl-files-page',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [FilesStore],
  templateUrl: './files.page.html',
  styleUrl: './files.page.css',
})
export class FilesPage {
  protected readonly store = inject(FilesStore);
  private readonly api = inject(FileApiService);
  private readonly storageApi = inject(StorageApiService);
  private readonly i18n = inject(I18nService);
  private readonly toast = inject(ToastService);
  private readonly confirm = inject(ConfirmDialogService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly canWrite = inject(PermissionService).has('FILE_WRITE');
  protected readonly kinds = FILE_KIND_FILTERS;
  protected readonly kind = signal('all');
  protected readonly criteria = signal<FileSearchCriteria>({
    fileName: null,
    storageId: null,
    mimeType: null,
    page: 0,
    size: FILE_PAGE_SIZE,
  });
  protected readonly storages = signal<readonly Storage[]>([]);
  protected readonly viewed = signal<StoredFile | null>(null);
  protected readonly uploadOpen = signal(false);
  protected readonly config = computed(() => {
    this.i18n.language();
    return buildFilesTableConfig(this.canWrite);
  });
  protected readonly filters = computed<FilterPanelField[]>(() => [
    {
      key: 'fileName',
      label: 'file.files.filter.name',
      type: 'text',
      placeholder: 'file.files.filter.name',
    },
    {
      key: 'storageId',
      label: 'file.files.filter.storage',
      type: 'select',
      options: this.storages().map((s) => ({ label: s.name, value: s.id })),
    },
  ]);
  protected readonly filterValues = computed(() => ({
    fileName: this.criteria().fileName ?? '',
    storageId: this.criteria().storageId,
  }));
  protected readonly initialFilterValues = { fileName: '', storageId: null };
  protected readonly storageNames = computed(
    () => new Map(this.storages().map((s) => [s.id, s.name])),
  );
  protected readonly bytes = formatBytes;

  constructor() {
    this.store.load(this.criteria());
    this.loadStorages();
  }

  protected date(value: Date | null): string {
    return formatDateTime(value);
  }

  protected onKind(kind: string): void {
    this.kind.set(kind);
    this.apply({ mimeType: mimeOfKind(kind), page: 0 });
  }

  protected onFilters(values: Record<string, unknown>): void {
    const fileName = ((values['fileName'] as string | null) ?? '').trim() || null;
    this.apply({ fileName, storageId: (values['storageId'] as string | null) || null, page: 0 });
  }

  protected onReset(): void {
    this.apply({ fileName: null, storageId: null, page: 0 });
  }

  protected onPage(page: TablePage): void {
    this.apply({ page: page.page, size: page.size });
  }

  protected async onCopy(file: StoredFile): Promise<void> {
    try {
      await navigator.clipboard.writeText(this.api.publicUrl(file.id));
      this.toast.success(this.i18n.t('file.files.copied'));
    } catch {
      this.toast.error(this.i18n.t('file.files.copyFailed'));
    }
  }

  protected onRowAction(event: { id: string; row: StoredFile }): void {
    if (event.id === 'copy') void this.onCopy(event.row);
    if (event.id === 'download') this.onDownload(event.row);
    if (event.id === 'delete' && this.canWrite) void this.onDelete(event.row);
  }

  protected onDownload(file: StoredFile): void {
    this.api
      .download(file.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (blob) => saveBlob(blob, file.name),
        error: (error: unknown) =>
          this.toast.error(
            fileErrorMessage(error, (key) => this.i18n.t(key)) ??
              this.i18n.t('file.files.downloadFailed'),
          ),
      });
  }

  /** Hộp xác nhận nằm dưới drawer nên đóng drawer trước, mở lại nếu người dùng giữ file hoặc xoá lỗi. */
  protected async onDelete(file: StoredFile): Promise<void> {
    const wasViewing = this.viewed();
    this.viewed.set(null);
    const ok = await this.confirm.confirm({
      title: 'file.files.deleteConfirm.title',
      message: this.i18n.t('file.files.deleteConfirm.message').replace('{name}', file.name),
      confirmText: 'file.files.delete',
      cancelText: 'file.keep',
      variant: 'danger',
    });
    if (!ok || !(await this.store.remove(file.id))) {
      this.viewed.set(wasViewing);
    }
  }

  protected onUploaded(): void {
    this.uploadOpen.set(false);
    this.store.load();
  }

  private loadStorages(): void {
    this.storageApi
      .search({ page: 0, size: FILE_LOOKUP_SIZE })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (page) => this.storages.set(page.items),
        error: (error: unknown) =>
          this.toast.error(
            fileErrorMessage(error, (key) => this.i18n.t(key)) ??
              this.i18n.t('file.storages.loadFailed'),
          ),
      });
  }

  private apply(change: Partial<FileSearchCriteria>): void {
    this.criteria.update((current) => ({ ...current, ...change }));
    this.store.load(this.criteria());
  }
}

function saveBlob(blob: Blob, name: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  URL.revokeObjectURL(url);
}
