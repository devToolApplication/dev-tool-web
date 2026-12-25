import { DestroyRef, Injectable, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { firstValueFrom } from 'rxjs';
import { ToastService } from '@core/notifications/toast.service';
import { SecretApiService } from '../api/secret-api.service';
import type { SecretRequest, SecretRow, SecretSearchCriteria, TtsKey } from '../models/secret.model';

@Injectable()
export class SecretsStore {
  private readonly api = inject(SecretApiService);
  private readonly toast = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);
  private sequence = 0;
  private criteria: SecretSearchCriteria | null = null;
  private readonly rowState = signal<SecretRow[]>([]);
  readonly rows = this.rowState.asReadonly();
  private readonly loadingState = signal(false);
  readonly loading = this.loadingState.asReadonly();
  private readonly pageState = signal({ page: 0, size: 10, totalElements: 0 });
  readonly page = this.pageState.asReadonly();
  private readonly errorState = signal<string | null>(null);
  readonly error = this.errorState.asReadonly();

  load(criteria: SecretSearchCriteria | null = this.criteria): void {
    if (!criteria) return;
    this.criteria = criteria;
    const sequence = ++this.sequence;
    this.loadingState.set(true);
    this.errorState.set(null);
    this.api.search(criteria).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (page) => {
        if (sequence !== this.sequence) return;
        const rows = page.items.map((secret) => ({ ...secret }));
        this.rowState.set(rows);
        this.pageState.set({ page: page.page, size: page.size, totalElements: page.totalElements });
        this.loadingState.set(false);
        if (!rows.some((secret) => secret.category === 'GOOGLE_TTS')) {
          return;
        }
        this.api.ttsKeys().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
          next: (keys) => {
            if (sequence !== this.sequence) return;
            const byId = new Map(keys.map((key) => [key.id, key]));
            this.rowState.set(rows.map((secret) => ({ ...secret, tts: byId.get(secret.id) })));
          },
          error: () => {
            if (sequence !== this.sequence) return;
            this.toast.error('aiAgent.secrets.ttsLoadFailed');
          },
        });
      },
      error: () => {
        if (sequence !== this.sequence) return;
        this.rowState.set([]);
        this.errorState.set('aiAgent.secrets.loadFailed');
        this.loadingState.set(false);
      },
    });
  }

  async remove(id: string): Promise<boolean> {
    try {
      await firstValueFrom(this.api.remove(id));
      this.toast.success('aiAgent.secrets.deleted');
      this.load();
      return true;
    } catch {
      this.toast.error('aiAgent.secrets.deleteFailed');
      return false;
    }
  }

  async setEnabled(row: SecretRow, enabled: boolean): Promise<boolean> {
    const request: SecretRequest = {
      category: row.category,
      code: row.code,
      name: row.name,
      enabled,
      description: row.description ?? '',
    };
    try {
      await firstValueFrom(this.api.update(row.id, request));
      this.toast.success(enabled ? 'aiAgent.secrets.enabledToast' : 'aiAgent.secrets.disabledToast');
      this.load();
      return true;
    } catch {
      this.toast.error('aiAgent.secrets.updateFailed');
      return false;
    }
  }

  ttsStatus(id: string): TtsKey | undefined {
    return this.rowState().find((row) => row.id === id)?.tts;
  }
}
