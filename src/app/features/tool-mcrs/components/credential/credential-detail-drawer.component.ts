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
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { extractErrorMessage } from '@core/http/error-message';
import { I18nService } from '@core/i18n/i18n.service';
import { CredentialsApiService } from '../../api/credentials-api.service';
import type { CredentialDetail } from '../../models/credential.model';
import { CredentialSecretsStore } from '../../stores/credential-secrets.store';

/** Drawer chi tiết: nạp thông tin không bí mật, xem bí mật theo yêu cầu qua `CredentialSecretsStore`. */
@Component({
  selector: 'tm-credential-detail-drawer',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [CredentialSecretsStore],
  templateUrl: './credential-detail-drawer.component.html',
  styleUrl: './credential-detail-drawer.component.css',
})
export class CredentialDetailDrawerComponent {
  private readonly api = inject(CredentialsApiService);
  private readonly i18n = inject(I18nService);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly secrets = inject(CredentialSecretsStore);

  readonly id = input<string | null>(null);
  readonly edit = output<CredentialDetail>();
  readonly remove = output<CredentialDetail>();
  readonly closed = output<void>();

  protected readonly detail = signal<CredentialDetail | null>(null);
  protected readonly loading = signal(false);
  protected readonly loadError = signal<string | null>(null);
  protected readonly open = computed(() => this.id() !== null);
  protected readonly info = computed(() => {
    const detail = this.detail();
    return detail
      ? [
          { label: 'toolMcrs.credentials.col.site', value: detail.site },
          { label: 'toolMcrs.credentials.col.username', value: detail.username },
        ]
      : [];
  });

  constructor() {
    effect(() => {
      const id = this.id();
      this.secrets.reset(id);
      this.detail.set(null);
      this.loadError.set(null);
      if (id) {
        this.load(id);
      }
    });
  }

  protected reload(): void {
    const id = this.id();
    if (id) {
      this.load(id);
    }
  }

  private load(id: string): void {
    this.loading.set(true);
    this.api
      .get(id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (detail) => {
          this.detail.set(detail);
          this.loading.set(false);
        },
        error: (error: unknown) => {
          this.loadError.set(extractErrorMessage(error) ?? this.i18n.t('toolMcrs.credentials.loadFailed'));
          this.loading.set(false);
        },
      });
  }
}
