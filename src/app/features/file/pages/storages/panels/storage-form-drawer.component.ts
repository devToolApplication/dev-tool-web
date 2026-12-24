import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
} from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { I18nService } from '@core/i18n/i18n.service';
import { ToastService } from '@core/notifications/toast.service';
import { StorageApiService } from '../../../api/storage-api.service';
import type { Secret } from '../../../models/secret.model';
import type { MetadataType, Storage } from '../../../models/storage.model';
import {
  GRANT_TYPES,
  METADATA_TYPES,
  buildMetadataRow,
  buildStorageForm,
  hasAdvancedConfig,
  toStorageRequest,
} from '../storage.form';
import { fileErrorMessage } from '../../../file-error';

/** `storage`: `undefined` đóng, `null` thêm mới, có giá trị là sửa. */
@Component({
  selector: 'fl-storage-form-drawer',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './storage-form-drawer.component.html',
  styleUrl: './storage-form-drawer.component.css',
})
export class StorageFormDrawerComponent {
  private readonly api = inject(StorageApiService);
  private readonly i18n = inject(I18nService);
  private readonly toast = inject(ToastService);
  private readonly cdr = inject(ChangeDetectorRef);

  readonly storage = input<Storage | null | undefined>(undefined);
  /** `null`: người xem không đọc được secret. */
  readonly secrets = input<readonly Secret[] | null>(null);
  readonly readOnly = input(false);
  readonly saved = output<void>();
  readonly closed = output<void>();

  protected form = buildStorageForm(null);
  protected readonly saving = signal(false);
  protected readonly serverError = signal<string | null>(null);
  protected readonly types = METADATA_TYPES.map((type) => ({ label: type, value: type }));
  protected readonly grantTypes = GRANT_TYPES.map((type) => ({ label: type, value: type }));
  protected readonly secretOptions = computed(() =>
    (this.secrets() ?? []).map((s) => ({ label: s.name, value: s.id })),
  );
  protected readonly title = computed(() =>
    this.storage() ? 'file.storages.editTitle' : 'file.storages.addTitle',
  );
  protected readonly isAdvanced = hasAdvancedConfig;

  constructor() {
    effect(() => {
      const storage = this.storage();
      const readOnly = this.readOnly();
      untracked(() => {
        if (storage === undefined) {
          return;
        }
        this.form = buildStorageForm(storage);
        if (readOnly) {
          this.form.disable();
        }
        this.serverError.set(null);
        this.cdr.markForCheck();
      });
    });
  }

  protected typeAt(index: number): MetadataType {
    return this.form.controls.metadata.at(index).controls.type.value;
  }

  protected addRow(): void {
    this.form.controls.metadata.push(buildMetadataRow());
  }

  protected removeRow(index: number): void {
    this.form.controls.metadata.removeAt(index);
  }

  protected async save(): Promise<void> {
    this.form.markAllAsTouched();
    if (this.form.invalid || this.saving()) {
      return;
    }
    this.serverError.set(null);
    this.saving.set(true);
    const current = this.storage();
    const request = toStorageRequest(this.form, !current);
    try {
      await firstValueFrom(
        current ? this.api.update(current.id, request) : this.api.create(request),
        { defaultValue: null },
      );
      this.toast.success(this.i18n.t('file.saved'));
      this.saved.emit();
    } catch (error) {
      this.serverError.set(
        fileErrorMessage(error, (key) => this.i18n.t(key)) ?? this.i18n.t('file.saveFailed'),
      );
    } finally {
      this.saving.set(false);
    }
  }
}
