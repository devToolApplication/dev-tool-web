import { DestroyRef, Injectable, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { extractErrorMessage } from '@core/http/error-message';
import { I18nService } from '@core/i18n/i18n.service';
import { ToastService } from '@core/notifications/toast.service';
import { TtsProfilesApiService } from '../api/tts-profiles-api.service';
import type { TtsProfile } from '../models/tts-profile.model';

@Injectable()
export class TtsProfilesStore {
  private readonly api = inject(TtsProfilesApiService);
  private readonly toast = inject(ToastService);
  private readonly i18n = inject(I18nService);
  private readonly destroyRef = inject(DestroyRef);
  private seq = 0;

  private readonly _profiles = signal<readonly TtsProfile[]>([]);
  readonly profiles = this._profiles.asReadonly();
  private readonly _loading = signal(false);
  readonly loading = this._loading.asReadonly();
  private readonly _error = signal<string | null>(null);
  readonly error = this._error.asReadonly();

  load(): void {
    const seq = ++this.seq;
    this._loading.set(true);
    this._error.set(null);
    this.api
      .list()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (profiles) => {
          if (seq !== this.seq) return;
          this._profiles.set(profiles);
          this._loading.set(false);
        },
        error: (error: unknown) => {
          if (seq !== this.seq) return;
          this._profiles.set([]);
          this._error.set(extractErrorMessage(error) ?? 'toolMcrs.ttsProfiles.loadFailed');
          this._loading.set(false);
        },
      });
  }

  remove(llmType: string): Promise<boolean> {
    return new Promise<boolean>((resolve) => {
      this.api
        .remove(llmType)
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: () => {
            this.toast.success(this.i18n.t('toolMcrs.ttsProfiles.deleted'));
            this.load();
            resolve(true);
          },
          error: (error: unknown) => {
            this.toast.error(extractErrorMessage(error) ?? this.i18n.t('toolMcrs.ttsProfiles.deleteFailed'));
            resolve(false);
          },
        });
    });
  }
}
