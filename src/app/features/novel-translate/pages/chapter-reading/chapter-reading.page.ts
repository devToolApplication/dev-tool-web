import { DOCUMENT } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  computed,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { Observable, Subscription, defer, fromEvent, identity } from 'rxjs';
import { PermissionService } from '@core/auth/permission.service';
import { extractErrorMessage } from '@core/http/error-message';
import { I18nService } from '@core/i18n/i18n.service';
import { NOTIFICATION_SOCKET } from '@core/integrations/notification-socket/notification-socket';
import { ResourceRefreshService } from '@core/notifications/resource-refresh.service';
import { ReadingApiService } from '../../api/reading-api.service';
import { ReviewApiService } from '../../api/review-api.service';
import { markQuotes } from '../../models/quote';
import type {
  ChapterReading,
  MemoryStep,
  ReadingIssue,
  ReadingSegment,
  ReviewNote,
} from '../../models/reading.model';
import { NOVEL_TRANSLATE_ROUTES } from '../../novel-translate.constants';
import { retryReload } from '@core/notifications/retry-reload';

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
  private readonly socket = inject(NOTIFICATION_SOCKET);
  private request: Subscription | null = null;
  /** Tăng khi đổi chương hoặc rời trang, để kết quả đến muộn của thao tác cũ bị bỏ qua. */
  private visit = 0;
  private readonly reviewApi = inject(ReviewApiService);

  protected novelId = '';
  protected chapterId = '';
  protected readonly reading = signal<ChapterReading | null>(null);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly showSource = signal(false);
  /** Trên điện thoại cột lỗi chỉ hiện khi mở. */
  protected readonly panelOpen = signal(false);
  protected readonly filterValues = ['ALL', 'SERIOUS', 'MINOR'] as const;
  protected readonly severity = signal<(typeof this.filterValues)[number]>('ALL');
  private readonly selected = signal<{ segmentId: string; quote: string } | null>(null);
  /** Câu đang được chọn để ghi chú (bấm vào câu hoặc bôi chữ). */
  protected readonly active = signal<string | null>(null);
  protected readonly offline = computed(() => this.socket.status() !== 'connected');
  protected readonly canExecute = computed(() => this.permissions.has('NOVEL_TRANSLATE_EXECUTE'));
  protected readonly canApprove = computed(() =>
    this.permissions.has('NOVEL_TRANSLATE_CONFIG_WRITE'),
  );
  protected readonly unsent = computed(
    () => this.reading()?.notes.filter((note) => note.status === 'UNSENT').length ?? 0,
  );
  protected readonly sendLabel = computed(() => {
    const label = this.i18n.t('novelTranslate.reading.send');
    return this.unsent() ? `${label} (${this.unsent()})` : label;
  });
  protected readonly acting = signal(false);
  protected readonly actionError = signal<string | null>(null);

  constructor() {
    const destroyRef = inject(DestroyRef);
    destroyRef.onDestroy(() => {
      this.visit++;
      this.cancel();
    });
    inject(ActivatedRoute)
      .paramMap.pipe(takeUntilDestroyed())
      .subscribe((params) => {
        this.novelId = params.get('novelId') ?? '';
        this.chapterId = params.get('chapterId') ?? '';
        this.reading.set(null);
        this.selected.set(null);
        this.active.set(null);
        this.panelOpen.set(false);
        this.severity.set('ALL');
        this.actionError.set(null);
        this.acting.set(false);
        this.visit++;
        this.load();
      });
    const document = inject(DOCUMENT);
    fromEvent(document, 'click')
      .pipe(takeUntilDestroyed())
      .subscribe((event) => this.closeMenus(event.target as Node));
    fromEvent(document, 'selectionchange')
      .pipe(takeUntilDestroyed())
      .subscribe(() => this.onSelection(document.getSelection()));
    inject(ResourceRefreshService)
      .watch('translation.pipeline')
      .pipe(takeUntilDestroyed())
      .subscribe(() => this.load(!this.loading()));
  }

  /** `silent`: tải lại sau thao tác hoặc theo sự kiện, giữ trang đang hiện (và ô đang gõ). */
  protected load(silent = false): void {
    this.cancel();
    if (!silent) {
      this.loading.set(true);
      this.error.set(null);
    }
    const read = defer(() => this.api.get(this.novelId, this.chapterId));
    this.request = read.pipe(silent ? retryReload() : identity).subscribe({
      next: (reading) => {
        this.reading.set(reading);
        this.loading.set(false);
        this.error.set(null);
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
      return sentence && this.host.nativeElement.contains(sentence)
        ? sentence.getAttribute('data-segment')
        : null;
    };
    const from = segmentOf(selection.anchorNode);
    const to = segmentOf(selection.focusNode);
    const quote = selection.isCollapsed ? '' : selection.toString().trim().slice(0, 1000);
    if (quote) {
      this.selected.set(from && from === to ? { segmentId: from, quote } : null);
      if (from && from === to) this.active.set(from);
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

  /** Các câu có lỗi, có ghi chú, hoặc đang chọn: hiện ở cột bên phải, đánh số theo thứ tự. */
  protected marked(reading: ChapterReading) {
    return reading.segments
      .map((segment, index) => ({
        segment,
        position: index + 1,
        notes: this.notesFor(reading, segment.id),
      }))
      .filter(
        (entry) =>
          entry.segment.issues.length || entry.notes.length || entry.segment.id === this.active(),
      )
      .map((entry, index) => ({ ...entry, mark: index + 1 }));
  }

  /** Lọc sau khi đánh số, để số bên lề và trong danh sách luôn khớp. */
  protected shown(reading: ChapterReading) {
    return this.marked(reading).filter(
      (entry) =>
        this.severity() === 'ALL' ||
        entry.segment.id === this.active() ||
        this.visibleIssues(entry.segment.issues).length > 0,
    );
  }

  protected visibleIssues(issues: readonly ReadingIssue[]): readonly ReadingIssue[] {
    const filter = this.severity();
    return filter === 'ALL'
      ? issues
      : issues.filter((issue) => (issue.severity === 'MINOR') === (filter === 'MINOR'));
  }

  /** "Chương 1: Tên" → "Chương 1" cho thanh công cụ; tên đầy đủ nằm trên đầu bản dịch. */
  protected shortTitle(title: string): string {
    return title.split(/[:：]/)[0];
  }

  protected markOf(reading: ChapterReading, segmentId: string): number | null {
    return this.marked(reading).find((entry) => entry.segment.id === segmentId)?.mark ?? null;
  }

  protected serious(issues: readonly ReadingIssue[]): boolean {
    return issues.some((issue) => issue.severity !== 'MINOR');
  }

  protected issueCount(reading: ChapterReading): number {
    return (
      reading.segments.reduce((total, segment) => total + segment.issues.length, 0) +
      reading.otherIssues.length +
      reading.notes.length
    );
  }

  protected parts(reading: ChapterReading, segment: ReadingSegment) {
    const text = segment.translated ?? '';
    return markQuotes(
      text.trim() ? text : this.i18n.t('novelTranslate.reading.emptySegment'),
      this.notesFor(reading, segment.id).map((note) => note.quote),
    );
  }

  private closeMenus(clicked: Node): void {
    this.host.nativeElement.querySelectorAll('details[open]').forEach((menu) => {
      if (!menu.contains(clicked)) menu.removeAttribute('open');
    });
  }

  protected send(): void {
    this.act(this.reviewApi.sendNotes(this.novelId, this.chapterId));
  }

  protected approve(): void {
    this.act(
      this.reviewApi.approve(this.novelId, this.chapterId, this.reading()?.draftJobId ?? null),
    );
  }

  protected resumeMemory(): void {
    this.act(this.reviewApi.resumeMemory(this.novelId, this.chapterId));
  }

  protected allDone(steps: readonly MemoryStep[]): boolean {
    return steps.every((step) => step.status === 'DONE');
  }

  protected readonly stepMark = { DONE: '✔', RUNNING: '…', FAILED: '✖', WAITING: '○' } as const;

  private act(request: Observable<void>): void {
    if (this.acting()) return;
    this.acting.set(true);
    this.actionError.set(null);
    const visit = this.visit;
    request.subscribe({
      next: () => {
        if (visit !== this.visit) return;
        this.acting.set(false);
        this.load(true);
      },
      error: (e: unknown) => {
        if (visit !== this.visit) return;
        this.acting.set(false);
        this.actionError.set(
          extractErrorMessage(e) ?? this.i18n.t('novelTranslate.reading.actionFailed'),
        );
        this.load(true);
      },
    });
  }

  private cancel(): void {
    this.request?.unsubscribe();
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
