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
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { I18nService } from '@core/i18n/i18n.service';
import { ToastService } from '@core/notifications/toast.service';
import { SecretApiService } from '../../../api/secret-api.service';
import type { Secret } from '../../../models/secret.model';
import { buildSecretForm, toSecretRequest } from '../secret.form';
import { extractErrorMessage } from '@core/http/error-message';

const OTHER = '__other';

@Component({
  selector: 'ai-secret-form-drawer',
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
  readonly categories = input<string[]>([]);
  readonly saved = output<void>();
  readonly closed = output<void>();
  protected form = buildSecretForm(null);
  protected readonly saving = signal(false);
  readonly codeError = signal<string | null>(null);
  protected readonly editing = computed(() => !!this.secret());
  protected readonly title = computed(() =>
    this.editing() ? 'aiAgent.secrets.editTitle' : 'aiAgent.secrets.addTitle',
  );
  protected readonly categoryOptions = computed(() => {
    this.i18n.language();
    return [
      ...[...new Set([...this.categories(), 'GOOGLE_TTS'])].sort().map((value) => ({ label: value, value })),
      { label: this.i18n.t('aiAgent.secrets.otherCategory'), value: OTHER },
    ];
  });
  protected readonly categoryChoice = new FormControl('', { nonNullable: true });
  protected readonly customCategory = signal(false);

  constructor() {
    this.categoryChoice.valueChanges
      .pipe(takeUntilDestroyed())
      .subscribe((value) => this.selectCategory(value));
    effect(() => {
      const secret = this.secret();
      untracked(() => {
        this.form = buildSecretForm(secret ?? null);
        this.codeError.set(null);
        this.customCategory.set(false);
        this.categoryChoice.setValue('', { emitEvent: false });
        this.cdr.markForCheck();
      });
    });
  }

  protected selectCategory(value: string): void {
    this.customCategory.set(value === OTHER);
    this.form.controls.category.setValue(value === OTHER ? '' : (value ?? ''));
  }

  protected async save(): Promise<void> {
    this.form.markAllAsTouched();
    if (this.form.invalid || this.saving()) return;
    this.saving.set(true);
    this.codeError.set(null);
    const secret = this.secret();
    try {
      const request = toSecretRequest(this.form);
      await firstValueFrom(
        secret ? this.api.update(secret.id, request) : this.api.create(request),
        { defaultValue: null },
      );
      this.toast.success('aiAgent.secrets.saved');
      this.saved.emit();
    } catch (error) {
      const message = extractErrorMessage(error) ?? this.i18n.t('aiAgent.secrets.saveFailed');
      if (typeof error === 'object' && error !== null && 'status' in error && error.status === 409) {
        this.codeError.set(message);
      } else {
        this.toast.error(message);
      }
    } finally {
      this.saving.set(false);
    }
  }
}
