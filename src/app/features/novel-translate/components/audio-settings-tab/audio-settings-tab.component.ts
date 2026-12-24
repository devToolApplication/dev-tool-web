import { ChangeDetectionStrategy, Component, OnInit, computed, inject, input, signal } from '@angular/core';
import { PermissionService } from '@core/auth/permission.service';
import { extractErrorMessage } from '@core/http/error-message';
import { I18nService } from '@core/i18n/i18n.service';
import { ToastService } from '@core/notifications/toast.service';
import { forkJoin } from 'rxjs';
import { AudioApiService } from '../../api/audio-api.service';
import type { SpeakerMode, VoiceProfile } from '../../models/audio.model';

/** Cài giọng đọc của một truyện: cấu hình máy, một giọng hay hai giọng. */
@Component({
  selector: 'nt-audio-settings-tab',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './audio-settings-tab.component.html',
  styleUrl: './audio-settings-tab.component.css',
})
export class AudioSettingsTabComponent implements OnInit {
  private readonly api = inject(AudioApiService);
  private readonly toast = inject(ToastService);
  private readonly i18n = inject(I18nService);

  readonly novelId = input.required<string>();

  protected readonly canWrite = inject(PermissionService).has('NOVEL_TRANSLATE_CONFIG_WRITE');
  private readonly profiles = signal<readonly VoiceProfile[]>([]);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly saving = signal(false);

  protected readonly llmType = signal('');
  protected readonly mode = signal<SpeakerMode>('SINGLE');
  protected readonly narrator = signal('');
  protected readonly dialogue = signal('');

  protected readonly profileOptions = computed(() =>
    this.profiles()
      .filter((p) => p.enabled)
      .map((p) => ({ value: p.llmType, label: p.name })),
  );
  protected readonly voices = computed(() =>
    (this.profiles().find((p) => p.llmType === this.llmType())?.voices ?? []).map((voice) => ({
      value: voice,
      label: voice,
    })),
  );
  protected readonly modeOptions = computed(() => {
    this.i18n.language();
    return (['SINGLE', 'DIALOGUE'] as const).map((value) => ({
      value,
      label: this.i18n.t(`novelTranslate.audio.mode.${value}`),
    }));
  });
  protected readonly canSave = computed(
    () =>
      this.canWrite &&
      !!this.llmType() &&
      !!this.narrator() &&
      (this.mode() !== 'DIALOGUE' || !!this.dialogue()),
  );

  ngOnInit(): void {
    this.load();
  }

  protected load(): void {
    this.loading.set(true);
    this.error.set(null);
    forkJoin({ profiles: this.api.profiles(), settings: this.api.settings(this.novelId()) }).subscribe({
      next: ({ profiles, settings }) => {
        this.profiles.set(profiles);
        if (settings) {
          this.llmType.set(settings.llmType);
          this.mode.set(settings.mode);
          this.narrator.set(settings.narratorVoice);
          this.dialogue.set(settings.dialogueVoice ?? '');
        }
        this.loading.set(false);
      },
      error: (error: unknown) => {
        this.error.set(extractErrorMessage(error) ?? 'novelTranslate.audio.loadFailed');
        this.loading.set(false);
      },
    });
  }

  /** Giọng thuộc về cấu hình máy, đổi cấu hình thì chọn lại giọng. */
  protected pickProfile(llmType: string): void {
    this.llmType.set(llmType);
    this.narrator.set('');
    this.dialogue.set('');
  }

  protected save(): void {
    if (!this.canSave() || this.saving()) return;
    this.saving.set(true);
    this.api
      .saveSettings(this.novelId(), {
        llmType: this.llmType(),
        mode: this.mode(),
        narratorVoice: this.narrator(),
        dialogueVoice: this.mode() === 'DIALOGUE' ? this.dialogue() : null,
        characterVoices: {},
      })
      .subscribe({
        next: () => {
          this.saving.set(false);
          this.toast.success(this.i18n.t('novelTranslate.audio.saved'));
        },
        error: (error: unknown) => {
          this.saving.set(false);
          this.toast.error(extractErrorMessage(error) ?? this.i18n.t('novelTranslate.audio.commandFailed'));
        },
      });
  }
}
