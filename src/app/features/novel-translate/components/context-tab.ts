import { Directive, OnInit, computed, inject, input, signal } from '@angular/core';
import { Observable } from 'rxjs';
import { PermissionService } from '@core/auth/permission.service';
import { extractErrorMessage } from '@core/http/error-message';
import { I18nService } from '@core/i18n/i18n.service';

/** Phần chung của các tab context: tải, lưu, báo lỗi và quyền sửa. */
@Directive()
export abstract class ContextTab<T> implements OnInit {
  private readonly permissions = inject(PermissionService);
  private readonly i18n = inject(I18nService);

  readonly novelId = input.required<string>();

  protected readonly canWrite = computed(() => this.permissions.has('NOVEL_TRANSLATE_CONFIG_WRITE'));
  protected readonly loading = signal(true);
  protected readonly loadError = signal<string | null>(null);
  protected readonly saving = signal(false);
  protected readonly error = signal<string | null>(null);

  protected abstract readonly loadFailed: string;
  protected abstract fetch(): Observable<T>;
  protected abstract show(data: T): void;

  ngOnInit(): void {
    this.load();
  }

  protected load(): void {
    this.loadError.set(null);
    this.fetch().subscribe({
      next: (data) => {
        this.show(data);
        this.loading.set(false);
      },
      error: (e: unknown) => {
        this.loadError.set(extractErrorMessage(e) ?? this.i18n.t(this.loadFailed));
        this.loading.set(false);
      },
    });
  }

  /** Lỗi thì giữ nguyên chữ đang gõ. */
  protected run(request: Observable<void>, done?: () => void): void {
    if (this.saving()) return;
    this.saving.set(true);
    this.error.set(null);
    request.subscribe({
      next: () => {
        this.saving.set(false);
        done?.();
        this.load();
      },
      error: (e: unknown) => {
        this.saving.set(false);
        this.error.set(extractErrorMessage(e) ?? this.i18n.t('novelTranslate.context.saveFailed'));
      },
    });
  }
}
