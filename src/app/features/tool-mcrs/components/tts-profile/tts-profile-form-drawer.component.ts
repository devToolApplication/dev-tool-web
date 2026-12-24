import { ChangeDetectionStrategy, ChangeDetectorRef, Component, effect, inject, input, output, signal } from '@angular/core';
import { extractErrorMessage } from '@core/http/error-message';
import { I18nService } from '@core/i18n/i18n.service';
import { ToastService } from '@core/notifications/toast.service';
import { firstValueFrom } from 'rxjs';
import { TtsProfilesApiService } from '../../api/tts-profiles-api.service';
import type { TtsProfile } from '../../models/tts-profile.model';
import { buildTtsProfileForm, envProblem, toTtsProfile } from './tts-profile.form';

/** Drawer thêm/sửa cấu hình máy đọc giọng; `profile` là `null` khi tạo mới. */
@Component({
  selector: 'tm-tts-profile-form-drawer',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './tts-profile-form-drawer.component.html',
  styleUrl: './tts-profile-form-drawer.component.css',
})
export class TtsProfileFormDrawerComponent {
  private readonly api = inject(TtsProfilesApiService);
  private readonly i18n = inject(I18nService);
  private readonly toast = inject(ToastService);
  private readonly cdr = inject(ChangeDetectorRef);

  readonly open = input(false);
  readonly profile = input<TtsProfile | null>(null);
  readonly saved = output<void>();
  readonly closed = output<void>();

  protected form = buildTtsProfileForm();
  protected readonly saving = signal(false);
  protected readonly serverError = signal<string | null>(null);

  constructor() {
    effect(() => {
      if (!this.open()) return;
      this.form = buildTtsProfileForm(this.profile() ?? undefined);
      this.serverError.set(null);
      this.cdr.markForCheck();
    });
  }

  protected invalid(name: keyof typeof this.form.controls): boolean {
    const control = this.form.controls[name];
    return control.invalid && control.touched;
  }

  protected envError(): string {
    return envProblem(this.form.controls.env.value) ?? '';
  }

  protected async save(): Promise<void> {
    this.serverError.set(null);
    this.form.markAllAsTouched();
    if (this.form.invalid || this.saving()) return;
    const profile = toTtsProfile(this.form.getRawValue());
    this.saving.set(true);
    try {
      await firstValueFrom(this.profile() ? this.api.update(profile) : this.api.create(profile));
      this.toast.success(this.i18n.t('toolMcrs.ttsProfiles.saved'));
      this.saved.emit();
    } catch (error) {
      this.serverError.set(extractErrorMessage(error) ?? this.i18n.t('toolMcrs.ttsProfiles.saveFailed'));
    } finally {
      this.saving.set(false);
      this.cdr.markForCheck();
    }
  }
}
