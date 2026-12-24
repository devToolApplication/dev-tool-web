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
import { SecretApiService } from '../../../api/secret-api.service';
import type { Secret } from '../../../models/secret.model';
import { buildSecretForm, toSecretRequest } from '../secret.form';
import { fileErrorMessage } from '../../../file-error';

/** `secret`: `undefined` đóng, `null` thêm mới, có giá trị là sửa. */
@Component({
  selector: 'fl-secret-form-drawer',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './secret-form-drawer.component.html',
  styleUrl: './secret-form-drawer.component.css',
})
export class SecretFormDrawerComponent {
  private readonly api = inject(SecretApiService);
  private readonly i18n = inject(I18nService);
  private readonly toast = inject(ToastService);
  private readonly cdr = inject(ChangeDetectorRef);

  readonly secret = input<Secret | null | undefined>(undefined);
  readonly saved = output<void>();
  readonly closed = output<void>();

  protected form = buildSecretForm(null);
  protected readonly saving = signal(false);
  protected readonly serverError = signal<string | null>(null);
  protected readonly editing = computed(() => !!this.secret());
  protected readonly title = computed(() =>
    this.editing() ? 'file.secrets.editTitle' : 'file.secrets.addTitle',
  );

  constructor() {
    effect(() => {
      const secret = this.secret();
      untracked(() => {
        // Đóng ngăn cũng dựng lại form để giá trị vừa gõ không còn trong bộ nhớ.
        this.form = buildSecretForm(secret ?? null);
        this.serverError.set(null);
        this.cdr.markForCheck();
      });
    });
  }

  protected async save(): Promise<void> {
    this.form.markAllAsTouched();
    if (this.form.invalid || this.saving()) {
      return;
    }
    this.serverError.set(null);
    this.saving.set(true);
    const current = this.secret();
    const request = toSecretRequest(this.form);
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
