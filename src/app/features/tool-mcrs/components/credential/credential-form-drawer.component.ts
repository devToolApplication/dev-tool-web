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
} from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { extractErrorMessage } from '@core/http/error-message';
import { I18nService } from '@core/i18n/i18n.service';
import { ToastService } from '@core/notifications/toast.service';
import { CredentialsApiService } from '../../api/credentials-api.service';
import type { CredentialDetail } from '../../models/credential.model';
import { buildCredentialForm, toCredentialInput } from './credential.form';

/** Drawer thêm/sửa tài khoản. `detail` là `null` khi tạo mới; bí mật không bao giờ nạp lại vào form. */
@Component({
  selector: 'tm-credential-form-drawer',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './credential-form-drawer.component.html',
  styleUrl: './credential-form-drawer.component.css',
})
export class CredentialFormDrawerComponent {
  private readonly api = inject(CredentialsApiService);
  private readonly i18n = inject(I18nService);
  private readonly toast = inject(ToastService);
  private readonly cdr = inject(ChangeDetectorRef);

  readonly open = input(false);
  readonly detail = input<CredentialDetail | null>(null);
  readonly saved = output<void>();
  readonly closed = output<void>();

  protected form = buildCredentialForm();
  protected readonly saving = signal(false);
  protected readonly serverError = signal<string | null>(null);
  protected readonly editing = computed(() => this.detail() !== null);
  protected readonly title = computed(() =>
    this.editing() ? 'toolMcrs.credentials.form.editTitle' : 'toolMcrs.credentials.form.addTitle',
  );

  constructor() {
    effect(() => {
      if (this.open()) {
        this.form = buildCredentialForm(this.detail() ?? undefined);
        this.serverError.set(null);
        this.cdr.markForCheck();
      }
    });
  }

  protected get hasTotp(): boolean {
    return this.detail()?.hasTotp === true;
  }

  protected get hasNote(): boolean {
    return this.detail()?.hasNote === true;
  }

  protected async save(): Promise<void> {
    this.serverError.set(null);
    this.form.markAllAsTouched();
    if (this.form.invalid || this.saving()) {
      return;
    }
    const input = toCredentialInput(this.form.getRawValue());
    const current = this.detail();
    this.saving.set(true);
    try {
      await firstValueFrom(
        current ? this.api.update(current.id, input, current.version) : this.api.create(input),
      );
      this.toast.success(this.i18n.t('toolMcrs.credentials.form.saved'));
      this.form.reset();
      this.saved.emit();
    } catch (error) {
      this.serverError.set(
        extractErrorMessage(error) ?? this.i18n.t('toolMcrs.credentials.form.saveFailed'),
      );
    } finally {
      this.saving.set(false);
      this.cdr.markForCheck();
    }
  }
}
