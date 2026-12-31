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
import { ProposalStore } from '../../stores/proposal.store';
import type {
  ChapterReading,
  ReadingIssue,
  ReadingSegment,
} from '../../models/reading.model';
import { NOVEL_TRANSLATE_ROUTES } from '../../novel-translate.constants';
import { retryReload } from '@core/notifications/retry-reload';
import { hasOpenNotes, hasTranslation, markedSegments, notesFor } from './chapter-reading.vm';

@Component({
  selector: 'nt-chapter-reading-page',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [ProposalStore],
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
  protected readonly proposals = inject(ProposalStore);
  private request: Subscription | null = null;
  /** Tăng khi đổi chương hoặc rời trang, để kết quả đến muộn của thao tác cũ bị bỏ qua. */
  private visit = 0;
  private readonly reviewApi = inject(ReviewApiService);

  protected novelId = '';
  protected chapterId = '';
  private readonly chapterNumber = signal<number | null>(null);
  protected readonly reading = signal<ChapterReading | null>(null);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly showSource = signal(false);
  /** Trên điện thoại cột lỗi chỉ hiện khi mở. */
  protected readonly panelOpen = signal(false);
  protected readonly selected = signal<{ segmentId: string; quote: string } | null>(null);
  /** Câu đang được chọn để ghi chú (bấm vào câu hoặc bôi chữ). */
  protected readonly active = signal<string | null>(null);
  protected readonly offline = computed(() => this.socket.status() !== 'connected');
  protected readonly canExecute = computed(() => this.permissions.has('NOVEL_TRANSLATE_EXECUTE'));
  protected readonly canApprove = computed(() =>
    this.permissions.has('NOVEL_TRANSLATE_CONFIG_WRITE'),
  );
  protected readonly acting = signal(false);
  protected readonly actionError = signal<string | null>(null);
  protected readonly hasChapterProposal = computed(() => {
    const chapterNumber = this.chapterNumber();
    return (
      chapterNumber !== null &&
      this.proposals.pending().some((proposal) => proposal.fromChapter === chapterNumber)
    );
  });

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
        const chapterNumber = Number(this.chapterId);
        this.chapterNumber.set(Number.isSafeInteger(chapterNumber) ? chapterNumber : null);
        this.reading.set(null);
        this.selected.set(null);
        this.active.set(null);
        this.panelOpen.set(false);
        this.actionError.set(null);
        this.acting.set(false);
        this.visit++;
        this.load();
        this.proposals.load(this.novelId);
      });
    const document = inject(DOCUMENT);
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

  protected readonly hasTranslation = hasTranslation;
  protected readonly hasOpenNotes = hasOpenNotes;
  protected readonly notesFor = notesFor;

  protected markOf(reading: ChapterReading, segmentId: string): number | null {
    const entries = markedSegments(reading, this.active());
    return entries.find((entry) => entry.segment.id === segmentId)?.mark ?? null;
  }

  /** Chọn câu từ cột lỗi: tô viền và cuộn lên đầu, để bảng trượt trên điện thoại không che. */
  protected jumpTo(segmentId: string): void {
    this.active.set(segmentId);
    const line = Array.from(
      this.host.nativeElement.querySelectorAll<HTMLElement>('[data-segment]'),
    ).find((element) => element.dataset['segment'] === segmentId);
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    line?.scrollIntoView?.({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
  }

  protected closePanel(): void {
    this.active.set(null);
    this.panelOpen.set(false);
  }

  protected serious(issues: readonly ReadingIssue[]): boolean {
    return issues.some((issue) => issue.severity !== 'MINOR');
  }

  protected parts(reading: ChapterReading, segment: ReadingSegment) {
    const text = segment.translated ?? '';
    return markQuotes(
      text.trim() ? text : this.i18n.t('novelTranslate.reading.emptySegment'),
      notesFor(reading, segment.id).map((note) => note.quote),
    );
  }

  protected send(): void {
    this.act(this.reviewApi.sendNotes(this.novelId, this.chapterId));
  }

  protected unqueue(): void {
    this.act(this.reviewApi.unqueue(this.novelId, this.chapterId));
  }

  protected approve(): void {
    this.act(
      this.reviewApi.approve(this.novelId, this.chapterId, this.reading()?.draftJobId ?? null),
    );
  }

  protected resumeMemory(): void {
    this.act(this.reviewApi.resumeMemory(this.novelId, this.chapterId));
  }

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

  protected viewProposals(): void {
    void this.router.navigate([NOVEL_TRANSLATE_ROUTES.novelDetail(this.novelId)], {
      queryParams: { tab: 'proposals' },
    });
  }
}
