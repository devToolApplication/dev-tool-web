import { Injectable, computed, inject, signal } from '@angular/core';
import { forkJoin } from 'rxjs';
import { extractErrorMessage } from '@core/http/error-message';
import { ChapterStatusApiService } from '../api/chapter-status-api.service';
import type { ChapterStatusRow } from '../models/novel.model';

/** Cỡ trang lớn nhất mà chapter-status trả. */
const MAX_PAGE = 200;
export const MAX_PICKED = 500;
/** Số chương chưa dịch chọn một lần. */
export const NEXT_COUNT = 50;

/** Chương đang dịch hoặc đang chờ tới lượt thì không chọn thêm được. */
export const selectable = (row: ChapterStatusRow): boolean => row.state !== 'TRANSLATING' && !row.queued;

/** Các chương đang chọn, giữ qua các trang. */
@Injectable()
export class ChapterSelectionStore {
  private readonly api = inject(ChapterStatusApiService);
  private readonly picked = signal<ReadonlyMap<string, ChapterStatusRow>>(new Map());

  readonly ids = computed<ReadonlySet<string>>(() => new Set(this.picked().keys()));
  readonly rows = computed(() => [...this.picked().values()].sort((a, b) => a.position - b.position));
  readonly error = signal<string | null>(null);

  clear(): void {
    this.picked.set(new Map());
  }

  toggle(row: ChapterStatusRow): void {
    this.set([row], !this.picked().has(row.chapterId));
  }

  set(rows: readonly ChapterStatusRow[], on: boolean): void {
    this.picked.update((current) => {
      const next = new Map(current);
      for (const row of rows) {
        if (!on) next.delete(row.chapterId);
        else if (selectable(row) && next.size < MAX_PICKED) next.set(row.chapterId, row);
      }
      return next;
    });
  }

  /** Chương được đánh số liền từ 1, nên khoảng chương tính được ra các trang cần tải. */
  selectRange(novelId: string, from: number, to: number): void {
    const first = Math.max(1, Math.min(from, to));
    const last = Math.min(Math.max(from, to), first + MAX_PICKED - 1);
    const pages = [];
    for (let p = Math.floor((first - 1) / MAX_PAGE); p <= Math.floor((last - 1) / MAX_PAGE); p++) {
      pages.push(this.api.list(novelId, p, MAX_PAGE, null));
    }
    this.error.set(null);
    forkJoin(pages).subscribe({
      next: (results) =>
        this.set(
          results.flatMap((r) => r.items).filter((row) => row.position >= first && row.position <= last),
          true,
        ),
      error: (e: unknown) => this.failed(e),
    });
  }

  selectNextUntranslated(novelId: string): void {
    this.error.set(null);
    this.api.list(novelId, 0, NEXT_COUNT, 'NOT_TRANSLATED', true).subscribe({
      next: (result) => {
        if (!result.items.length) this.error.set('novelTranslate.chapters.nothingNext');
        this.set(result.items, true);
      },
      error: (e: unknown) => this.failed(e),
    });
  }

  private failed(error: unknown): void {
    this.error.set(extractErrorMessage(error) ?? 'novelTranslate.chapters.loadFailed');
  }
}
