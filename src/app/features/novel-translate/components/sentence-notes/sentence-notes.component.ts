import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Observable } from 'rxjs';
import { PermissionService } from '@core/auth/permission.service';
import { extractErrorMessage } from '@core/http/error-message';
import { I18nService } from '@core/i18n/i18n.service';
import { ReviewApiService } from '../../api/review-api.service';
import { isOpenNote, type ReviewNote } from '../../models/reading.model';

/** Ghi chú của một câu: xem, thêm, sửa, xoá. */
@Component({
  selector: 'nt-sentence-notes',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './sentence-notes.component.html',
  styleUrl: './sentence-notes.component.css',
})
export class SentenceNotesComponent {
  private readonly api = inject(ReviewApiService);
  private readonly i18n = inject(I18nService);
  private readonly permissions = inject(PermissionService);
  private readonly destroyRef = inject(DestroyRef);

  readonly novelId = input.required<string>();
  readonly chapterId = input.required<string>();
  readonly segmentId = input('');
  readonly notes = input<readonly ReviewNote[]>([]);
  /** Chữ người dùng đang bôi trong câu này. */
  readonly quote = input<string | null>(null);
  readonly editable = input(false);
  readonly canAdd = input(true);
  readonly jumpToSentence = input(false);
  readonly changed = output<void>();
  readonly sentenceSelect = output<string>();

  /** null: đóng; '': đang viết ghi chú mới; khác: đang sửa ghi chú có id đó. */
  protected readonly editing = signal<string | null>(null);
  protected readonly draft = signal('');
  protected readonly draftQuote = signal<string | null>(null);
  protected readonly applyToNovel = signal(false);
  protected readonly canApplyToNovel = computed(() => this.permissions.has('NOVEL_TRANSLATE_CONFIG_WRITE'));
  protected readonly saving = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly isFinishedExpanded = signal(false);
  protected readonly finishedNotes = computed(() => this.notes().filter((note) => !isOpenNote(note)));
  protected readonly visibleNotes = computed(() =>
    this.isFinishedExpanded() ? this.notes() : this.notes().filter(isOpenNote),
  );
  protected readonly sentenceJumpEnabled = computed(
    () => this.jumpToSentence() && !!this.segmentId(),
  );
  protected readonly isOpenNote = isOpenNote;
  protected readonly finishedLabel = computed(() =>
    this.i18n
      .t('novelTranslate.notes.done')
      .replace('{count}', String(this.finishedNotes().length)),
  );

  protected add(): void {
    this.open('', '', this.quote());
  }

  protected edit(note: ReviewNote): void {
    this.open(note.id, note.text, note.quote);
  }

  protected cancel(): void {
    this.editing.set(null);
    this.error.set(null);
  }

  protected save(): void {
    const id = this.editing();
    const text = this.draft().trim();
    if (id === null || !text || this.saving()) return;
    const request = id
      ? this.api.updateNote(this.novelId(), this.chapterId(), id, text)
      : this.api.addNote(this.novelId(), this.chapterId(), {
          segmentId: this.segmentId(),
          quote: this.draftQuote(),
          text,
          ...(this.applyToNovel() ? { applyToNovel: true } : {}),
        });
    this.run(request, () => this.editing.set(null));
  }

  protected remove(note: ReviewNote): void {
    if (this.saving()) return;
    this.run(this.api.deleteNote(this.novelId(), this.chapterId(), note.id));
  }

  protected dismiss(note: ReviewNote): void {
    if (!this.editable() || this.saving()) return;
    this.run(this.api.dismissNote(this.novelId(), this.chapterId(), note.id));
  }

  protected toggleFinished(): void {
    this.isFinishedExpanded.update((expanded) => !expanded);
  }

  protected selectSentence(): void {
    if (this.sentenceJumpEnabled()) {
      this.sentenceSelect.emit(this.segmentId());
    }
  }

  private open(id: string, text: string, quote: string | null): void {
    this.editing.set(id);
    this.draft.set(text);
    this.draftQuote.set(quote);
    this.applyToNovel.set(false);
    this.error.set(null);
  }

  /** Lỗi thì giữ nguyên ô đang gõ. */
  private run(request: Observable<void>, onDone?: () => void): void {
    this.saving.set(true);
    this.error.set(null);
    request.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        this.saving.set(false);
        onDone?.();
        this.changed.emit();
      },
      error: (e: unknown) => {
        this.saving.set(false);
        this.error.set(extractErrorMessage(e) ?? this.i18n.t('novelTranslate.notes.saveFailed'));
      },
    });
  }
}
