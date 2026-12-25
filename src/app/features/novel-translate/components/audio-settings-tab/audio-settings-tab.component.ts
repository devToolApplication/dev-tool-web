import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject, input, signal } from '@angular/core';
import { PermissionService } from '@core/auth/permission.service';
import { extractErrorMessage } from '@core/http/error-message';
import { I18nService } from '@core/i18n/i18n.service';
import { ToastService } from '@core/notifications/toast.service';
import { forkJoin, type Subscription } from 'rxjs';
import { AudioApiService } from '../../api/audio-api.service';
import { GlossaryApiService } from '../../api/glossary-api.service';
import type { GlossaryEntryRow } from '../../models/glossary-entry.model';
import type { SpeakerMode, VoiceProfile } from '../../models/audio.model';

/** `app-select` coi chuỗi rỗng là chưa chọn nên "theo giọng thoại" cần một giá trị riêng. */
export const SAME_AS_DIALOGUE = '__dialogue__';

/** Cài giọng đọc của một truyện: cấu hình máy, một giọng, hai giọng hay theo nhân vật. */
@Component({
  selector: 'nt-audio-settings-tab',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './audio-settings-tab.component.html',
  styleUrl: './audio-settings-tab.component.css',
})
export class AudioSettingsTabComponent implements OnInit {
  private readonly api = inject(AudioApiService);
  private readonly glossary = inject(GlossaryApiService);
  private readonly toast = inject(ToastService);
  private readonly i18n = inject(I18nService);

  readonly novelId = input.required<string>();

  /** Giọng đang nghe thử; rỗng là không phát. */
  protected readonly playing = signal('');
  /** Giọng đang tải mẫu, chưa có tiếng. */
  protected readonly fetching = signal('');
  private sample: { audio: HTMLAudioElement; src: string } | null = null;
  private loadingSample: Subscription | null = null;

  constructor() {
    inject(DestroyRef).onDestroy(() => this.stopSample());
  }

  protected readonly sameAsDialogue = SAME_AS_DIALOGUE;
  protected readonly canWrite = inject(PermissionService).has('NOVEL_TRANSLATE_CONFIG_WRITE');
  private readonly profiles = signal<readonly VoiceProfile[]>([]);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly saving = signal(false);

  protected readonly llmType = signal('');
  protected readonly mode = signal<SpeakerMode>('SINGLE');
  protected readonly narrator = signal('');
  protected readonly dialogue = signal('');
  private readonly characters = signal<Readonly<Record<string, string>>>({});
  protected readonly persons = signal<readonly GlossaryEntryRow[]>([]);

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
  protected readonly characterOptions = computed(() => {
    this.i18n.language();
    return [{ value: SAME_AS_DIALOGUE, label: this.i18n.t('novelTranslate.audio.sameAsDialogue') }, ...this.voices()];
  });
  protected readonly modeOptions = computed(() => {
    this.i18n.language();
    return (['SINGLE', 'DIALOGUE', 'CHARACTER'] as const).map((value) => ({
      value,
      label: this.i18n.t(`novelTranslate.audio.mode.${value}`),
    }));
  });
  protected readonly canSave = computed(
    () =>
      this.canWrite &&
      !!this.llmType() &&
      !!this.narrator() &&
      (this.mode() === 'SINGLE' || !!this.dialogue()),
  );

  ngOnInit(): void {
    this.load();
  }

  protected load(): void {
    this.loading.set(true);
    this.error.set(null);
    forkJoin({
      profiles: this.api.profiles(),
      settings: this.api.settings(this.novelId()),
      terms: this.glossary.list(this.novelId()),
    }).subscribe({
      next: ({ profiles, settings, terms }) => {
        this.profiles.set(profiles);
        this.persons.set(terms.filter((t) => t.type === 'person' && t.status !== 'DEPRECATED'));
        if (settings) {
          this.llmType.set(settings.llmType);
          this.mode.set(settings.mode);
          this.narrator.set(settings.narratorVoice);
          this.dialogue.set(settings.dialogueVoice ?? '');
          this.characters.set(settings.characterVoices);
        }
        this.loading.set(false);
      },
      error: (error: unknown) => {
        this.error.set(extractErrorMessage(error) ?? 'novelTranslate.audio.loadFailed');
        this.loading.set(false);
      },
    });
  }

  protected hasSample(voice: string): boolean {
    return !!this.sampleOf(voice);
  }

  /** Bấm giọng đang phát thì dừng; bấm giọng khác thì dừng cái cũ rồi phát. */
  protected preview(voice: string): void {
    const again = this.playing() === voice;
    this.stopSample();
    const fileId = this.sampleOf(voice);
    if (again || !fileId) return;
    this.playing.set(voice);
    this.fetching.set(voice);
    this.loadingSample = this.api.download(fileId).subscribe({
      next: (blob) => {
        const src = URL.createObjectURL(blob);
        const audio = new Audio(src);
        this.sample = { audio, src };
        audio.onended = () => this.stopSample();
        // Đã đổi sang giọng khác thì kết quả của giọng cũ không còn ý nghĩa.
        const current = () => this.sample?.audio === audio;
        audio.play()?.then(
          () => current() && this.fetching.set(''),
          () => current() && this.sampleFailed(),
        );
      },
      error: () => this.sampleFailed(),
    });
  }

  private sampleOf(voice: string): string | undefined {
    return this.profiles().find((p) => p.llmType === this.llmType())?.voiceSamples?.[voice];
  }

  private sampleFailed(): void {
    this.stopSample();
    this.toast.error(this.i18n.t('novelTranslate.audio.listenFailed'));
  }

  private stopSample(): void {
    this.loadingSample?.unsubscribe();
    this.loadingSample = null;
    if (this.sample) {
      this.sample.audio.pause();
      URL.revokeObjectURL(this.sample.src);
      this.sample = null;
    }
    this.playing.set('');
    this.fetching.set('');
  }

  /** Giọng thuộc về cấu hình máy, đổi cấu hình thì chọn lại giọng. */
  protected pickProfile(llmType: string): void {
    this.stopSample();
    this.llmType.set(llmType);
    this.narrator.set('');
    this.dialogue.set('');
    this.characters.set({});
  }

  protected voiceOf(personId: string): string {
    return this.characters()[personId] ?? SAME_AS_DIALOGUE;
  }

  protected pickCharacter(personId: string, voice: string): void {
    this.characters.update((current) => {
      const { [personId]: _previous, ...others } = current;
      return voice && voice !== SAME_AS_DIALOGUE ? { ...others, [personId]: voice } : others;
    });
  }

  protected save(): void {
    if (!this.canSave() || this.saving()) return;
    this.saving.set(true);
    this.api
      .saveSettings(this.novelId(), {
        llmType: this.llmType(),
        mode: this.mode(),
        narratorVoice: this.narrator(),
        dialogueVoice: this.mode() === 'SINGLE' ? null : this.dialogue(),
        characterVoices: this.mode() === 'CHARACTER' ? this.characters() : {},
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
