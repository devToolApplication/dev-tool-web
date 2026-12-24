import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import type { Subscription } from 'rxjs';
import { I18nService } from '@core/i18n/i18n.service';
import { ToastService } from '@core/notifications/toast.service';
import type { AppFileSelectEvent } from '@shared/ui/primitives/fileupload/fileupload';
import { FileApiService } from '../../../api/file-api.service';
import { FILE_MAX_BYTES } from '../../../file.constants';
import type { Storage } from '../../../models/storage.model';
import { formatBytes } from '../files.vm';
import { fileErrorMessage } from '../../../file-error';

@Component({
  selector: 'fl-file-upload-dialog',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './file-upload-dialog.component.html',
  styleUrl: './file-upload-dialog.component.css',
})
export class FileUploadDialogComponent {
  private readonly api = inject(FileApiService);
  private readonly i18n = inject(I18nService);
  private readonly toast = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);
  private upload: Subscription | null = null;

  readonly open = input(false);
  readonly storages = input<readonly Storage[]>([]);
  readonly uploaded = output<void>();
  readonly closed = output<void>();

  protected readonly file = signal<File | null>(null);
  /** `null`: để BE dùng kho mặc định. */
  protected readonly storageId = signal<string | null>(null);
  /** `null`: không đang tải. */
  protected readonly percent = signal<number | null>(null);
  protected readonly error = signal<string | null>(null);
  protected readonly options = computed(() =>
    this.storages()
      .filter((s) => s.status === 'ACTIVE')
      .map((s) => ({ label: s.name, value: s.id })),
  );
  /** Không chọn kho mà cũng không có kho mặc định đang bật thì BE từ chối. */
  protected readonly needsStorage = computed(
    () =>
      !this.storageId() &&
      this.storages().length > 0 &&
      !this.storages().some((s) => s.defaultActive && s.status === 'ACTIVE'),
  );
  protected readonly sizeLabel = computed(() => formatBytes(this.file()?.size ?? null));

  constructor() {
    effect(() => {
      if (this.open()) {
        untracked(() => this.reset());
      }
    });
  }

  protected onSelect(event: AppFileSelectEvent): void {
    const file = event.files[0] ?? null;
    const tooBig = file !== null && file.size > FILE_MAX_BYTES;
    this.error.set(tooBig ? this.i18n.t('file.upload.tooBig') : null);
    this.file.set(tooBig ? null : file);
  }

  protected onUpload(): void {
    const file = this.file();
    if (!file || this.needsStorage() || this.percent() !== null) {
      return;
    }
    this.percent.set(0);
    this.error.set(null);
    this.upload = this.api
      .upload(file, this.storageId())
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (progress) => {
          this.percent.set(progress.percent);
          if (progress.done) {
            this.toast.success(this.i18n.t('file.upload.done').replace('{name}', file.name));
            this.uploaded.emit();
          }
        },
        error: (error: unknown) => {
          this.percent.set(null);
          this.error.set(
            fileErrorMessage(error, (key) => this.i18n.t(key)) ?? this.i18n.t('file.upload.failed'),
          );
        },
      });
  }

  /** Đóng khi đang tải là huỷ request. */
  protected onClose(): void {
    this.reset();
    this.closed.emit();
  }

  private reset(): void {
    this.upload?.unsubscribe();
    this.upload = null;
    this.file.set(null);
    this.storageId.set(null);
    this.percent.set(null);
    this.error.set(null);
  }
}
