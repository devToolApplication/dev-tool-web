import { DOCUMENT } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { Subscription, fromEvent } from 'rxjs';
import { PermissionService } from '@core/auth/permission.service';
import { extractErrorMessage } from '@core/http/error-message';
import { I18nService } from '@core/i18n/i18n.service';
import { ReadingApiService } from '../../api/reading-api.service';
import { markQuotes } from '../../models/quote';
import type { ChapterReading, ReadingIssue, ReadingSegment, ReviewNote } from '../../models/reading.model';
import { NOVEL_TRANSLATE_ROUTES } from '../../novel-translate.constants';

@Component({
  selector: 'nt-chapter-reading-page',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './chapter-reading.page.html',
  styleUrl: './chapter-reading.page.css',
})
export class ChapterReadingPage {
  private readonly api = inject(ReadingApiService);
  private readonly router = inject(Router);
  private readonly i18n = inject(I18nService);
  private readonly permissions = inject(PermissionService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private request: Subscription | null = null;

  protected novelId = '';
  protected chapterId = '';
  protected readonly reading = signal<ChapterReading | null>(null);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly showSource = signal(false);
  private readonly selected = signal<{ segmentId: string; quote: string } | null>(null);
  protected readonly canExecute = computed(() => this.permissions.has('NOVEL_TRANSLATE_EXECUTE'));

  constructor() {
    const destroyRef = inject(DestroyRef);
    destroyRef.onDestroy(() => this.request?.unsubscribe());
    inject(ActivatedRoute)
      .paramMap.pipe(takeUntilDestroyed())
      .subscribe((params) => {
        this.novelId = params.get('novelId') ?? '';
        this.chapterId = params.get('chapterId') ?? '';
        this.reading.set(null);
        this.selected.set(null);
        this.load();
      });
    const document = inject(DOCUMENT);
    fromEvent(document, 'selectionchange')
      .pipe(takeUntilDestroyed())
      .subscribe(() => this.onSelection(document.getSelection()));
  }

  /** `silent`: tải lại sau thao tác hoặc theo chu kỳ, giữ trang đang hiện (và ô đang gõ). */
  protected load(silent = false): void {
    this.request?.unsubscribe();
    if (!silent) {
      this.loading.set(true);
      this.error.set(null);
    }
    this.request = this.api.get(this.novelId, this.chapterId).subscribe({
      next: (reading) => {
        this.reading.set(reading);
        this.loading.set(false);
      },
      error: (e: unknown) => {
        if (silent) return;
        this.error.set(extractErrorMessage(e) ?? this.i18n.t('novelTranslate.reading.loadFailed'));
        this.loading.set(false);
      },
    });
  }

  /**
   * Nhớ đoạn đang bôi trong một câu. Bấm nút ghi chú làm mất vùng chọn, nên vùng rỗng ngoài câu
   * không xoá đoạn đã nhớ; bôi qua hai câu thì bỏ.
   */
  protected onSelection(selection: Selection | null): void {
    if (!selection) return;
    const segmentOf = (node: Node | null) => {
      const element = node instanceof Element ? node : node?.parentElement;
      const sentence = element?.closest('[data-segment]');
      return sentence && this.host.nativeElement.contains(sentence) ? sentence.getAttribute('data-segment') : null;
    };
    const from = segmentOf(selection.anchorNode);
    const to = segmentOf(selection.focusNode);
    const quote = selection.isCollapsed ? '' : selection.toString().trim().slice(0, 1000);
    if (quote) {
      this.selected.set(from && from === to ? { segmentId: from, quote } : null);
    } else if (from) {
      this.selected.set(null);
    }
  }

  protected quoteFor(segmentId: string): string | null {
    const selected = this.selected();
    return selected?.segmentId === segmentId ? selected.quote : null;
  }

  protected notesFor(reading: ChapterReading, segmentId: string): ReviewNote[] {
    return reading.notes.filter((note) => note.segmentId === segmentId);
  }

  /** Ghi chú cho câu không còn trong chương vẫn phải thấy được. */
  protected orphanNotes(reading: ChapterReading): ReviewNote[] {
    const ids = new Set(reading.segments.map((segment) => segment.id));
    return reading.notes.filter((note) => !ids.has(note.segmentId));
  }

  protected parts(reading: ChapterReading, segment: ReadingSegment) {
    const text = segment.translated ?? '';
    return markQuotes(
      text.trim() ? text : this.i18n.t('novelTranslate.reading.emptySegment'),
      this.notesFor(reading, segment.id).map((note) => note.quote),
    );
  }

  protected changed(): void {
    this.selected.set(null);
    this.load(true);
  }

  protected hasTranslation(reading: ChapterReading): boolean {
    return reading.segments.some((segment) => segment.translated !== null);
  }

  protected explain(issues: readonly ReadingIssue[]): string {
    return issues.map((issue) => `${issue.severity}: ${issue.note}`).join('\n');
  }

  protected toggleSource(): void {
    this.showSource.update((shown) => !shown);
  }

  protected open(chapterId: string): void {
    void this.router.navigate([NOVEL_TRANSLATE_ROUTES.reading(this.novelId, chapterId)]);
  }

  protected back(): void {
    void this.router.navigate([NOVEL_TRANSLATE_ROUTES.novelDetail(this.novelId)]);
  }
}
