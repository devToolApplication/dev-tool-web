import { DestroyRef, Injectable, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { extractErrorMessage } from '@core/http/error-message';
import { I18nService } from '@core/i18n/i18n.service';
import { ToastService } from '@core/notifications/toast.service';
import type { Observable } from 'rxjs';
import { AudioApiService } from '../api/audio-api.service';
import type { ChapterAudio } from '../models/audio.model';
import { isWaiting } from '../models/audio-view';

export const AUDIO_REFRESH_MS = 30_000;

/** Audio của các chương trong một truyện và trình phát đang mở. */
@Injectable()
export class AudioStore {
  private readonly api = inject(AudioApiService);
  private readonly toast = inject(ToastService);
  private readonly i18n = inject(I18nService);
  private readonly destroyRef = inject(DestroyRef);
  private novelId = '';
  private timer: ReturnType<typeof setTimeout> | null = null;

  private readonly _byChapter = signal<ReadonlyMap<string, ChapterAudio>>(new Map());
  readonly byChapter = this._byChapter.asReadonly();
  private readonly _busy = signal(false);
  readonly busy = this._busy.asReadonly();
  private readonly _player = signal<{ src: string; title: string } | null>(null);
  readonly player = this._player.asReadonly();

  constructor() {
    this.destroyRef.onDestroy(() => {
      this.stopTimer();
      this.closePlayer();
    });
  }

  load(novelId: string = this.novelId): void {
    this.novelId = novelId;
    this.fetch(false);
  }

  convert(chapterIds: readonly string[], done: () => void): void {
    this.command(this.api.queue(this.novelId, chapterIds), done, ({ queued, skipped }) =>
      this.toast.success(
        this.summary(['queued', queued.length], ['skipped', skipped.length]),
      ),
    );
  }

  cancel(chapterIds: readonly string[], done: () => void): void {
    this.command(this.api.cancel(this.novelId, chapterIds), done, ({ cancelled, running }) =>
      this.toast.info(
        this.summary(['cancelled', cancelled.length], ['stillRunning', running.length]),
      ),
    );
  }

  listen(fileId: string, title: string): void {
    this.api
      .download(fileId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (blob) => {
          this.closePlayer();
          this._player.set({ src: URL.createObjectURL(blob), title });
        },
        error: () => this.toast.error(this.i18n.t('novelTranslate.audio.listenFailed')),
      });
  }

  closePlayer(): void {
    const player = this._player();
    if (player) URL.revokeObjectURL(player.src);
    this._player.set(null);
  }

  private summary(...parts: [string, number][]): string {
    return parts
      .filter(([, count], index) => index === 0 || count > 0)
      .map(([key, count]) => `${this.i18n.t(`novelTranslate.audio.${key}`)} ${count}`)
      .join(', ');
  }

  private command<T>(request: Observable<T>, done: () => void, report: (result: T) => void): void {
    if (this._busy()) return;
    this._busy.set(true);
    request.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (result) => {
        this._busy.set(false);
        report(result);
        done();
        this.fetch(true);
      },
      error: (error: unknown) => {
        this._busy.set(false);
        this.toast.error(extractErrorMessage(error) ?? this.i18n.t('novelTranslate.audio.commandFailed'));
      },
    });
  }

  /** `quiet`: làm mới định kỳ; lỗi thì giữ dữ liệu đang hiện và thử lại ở lượt sau. */
  private fetch(quiet: boolean): void {
    this.stopTimer();
    this.api
      .list(this.novelId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (items) => {
          this._byChapter.set(new Map(items.map((item) => [item.chapterId, item])));
          this.schedule();
        },
        error: (error: unknown) => {
          if (quiet) return this.schedule();
          this.toast.error(extractErrorMessage(error) ?? this.i18n.t('novelTranslate.audio.loadFailed'));
        },
      });
  }

  private schedule(): void {
    this.stopTimer();
    if ([...this._byChapter().values()].some((item) => isWaiting(item.status))) {
      this.timer = setTimeout(() => this.fetch(true), AUDIO_REFRESH_MS);
    }
  }

  private stopTimer(): void {
    if (this.timer !== null) clearTimeout(this.timer);
    this.timer = null;
  }
}
