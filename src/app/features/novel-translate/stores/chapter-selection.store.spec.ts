import { TestBed } from '@angular/core/testing';
import { Observable, Subject, of, throwError } from 'rxjs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiEnvelopeError } from '@core/http/error-message';
import { ChapterStatusApiService } from '../api/chapter-status-api.service';
import type { ChapterStatusRow, StateCounts } from '../models/novel.model';
import { ChapterSelectionStore } from './chapter-selection.store';

const chapter = (position: number): ChapterStatusRow => ({
  chapterId: String(position).padStart(6, '0'),
  title: `Chapter ${position}`,
  position,
  segmentCount: 1,
  state: 'NOT_TRANSLATED',
  issueCount: 0,
  hasTranslation: false,
});

const page = (
  items: ChapterStatusRow[],
  currentPage: number,
  totalPages: number,
): {
  items: ChapterStatusRow[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  counts: StateCounts;
} => ({
  items,
  page: currentPage,
  size: 200,
  totalElements: totalPages * 200,
  totalPages,
  counts: {} as StateCounts,
});

function setup(
  list: (...args: unknown[]) => Observable<ReturnType<typeof page>> = (_novel, currentPage) =>
    of(page([], Number(currentPage), 1)),
) {
  TestBed.configureTestingModule({
    providers: [ChapterSelectionStore, { provide: ChapterStatusApiService, useValue: { list } }],
  });
  return TestBed.inject(ChapterSelectionStore);
}

function delayedPages(totalPages: number, itemsPerPage = 200) {
  let active = 0;
  let peak = 0;
  const list = vi.fn(
    (_novel: unknown, pageNumber: unknown) =>
      new Observable<ReturnType<typeof page>>((subscriber) => {
        active++;
        peak = Math.max(peak, active);
        const currentPage = Number(pageNumber);
        const timer = setTimeout(() => {
          const start = currentPage * itemsPerPage + 1;
          subscriber.next(
            page(
              Array.from({ length: itemsPerPage }, (_, index) => chapter(start + index)),
              currentPage,
              totalPages,
            ),
          );
          subscriber.complete();
        }, 0);
        return () => {
          clearTimeout(timer);
          active--;
        };
      }),
  );
  return { list, peak: () => peak };
}

describe('ChapterSelectionStore', () => {
  afterEach(() => {
    vi.useRealTimers();
    TestBed.resetTestingModule();
  });

  it('allows toggle and page selection beyond 500 chapters', () => {
    const store = setup();
    const rows = Array.from({ length: 1_200 }, (_, index) => chapter(index + 1));

    rows.forEach((row) => store.toggle(row));
    expect(store.ids().size).toBe(1_200);
    store.clear();
    store.set(rows, true);
    expect(store.ids().size).toBe(1_200);
  });

  it('selects a whole range with at most four page requests in flight', async () => {
    vi.useFakeTimers();
    const requests = delayedPages(6);
    const store = setup(requests.list);

    store.selectRange('novel-1', 1, 1_200);
    await vi.runAllTimersAsync();

    expect(requests.list).toHaveBeenCalledTimes(6);
    expect(requests.peak()).toBeLessThanOrEqual(4);
    expect(store.ids().size).toBe(1_200);
  });

  it('asks for no pages past the last one when the range is far too wide', async () => {
    vi.useFakeTimers();
    const requests = delayedPages(6);
    const store = setup(requests.list);

    store.selectRange('novel-1', 1, 999_999);
    await vi.runAllTimersAsync();

    expect(requests.list).toHaveBeenCalledTimes(6);
    expect(store.ids().size).toBe(1_200);
  });

  it('selects every untranslated page using 200-row pages and excludes queued chapters', async () => {
    vi.useFakeTimers();
    const requests = delayedPages(7);
    const store = setup(requests.list);

    store.selectAllUntranslated('novel-1');
    await vi.runAllTimersAsync();

    expect(requests.list).toHaveBeenCalledTimes(7);
    expect(requests.list).toHaveBeenCalledWith('novel-1', 0, 200, 'NOT_TRANSLATED', true);
    expect(requests.list).toHaveBeenCalledWith('novel-1', 6, 200, 'NOT_TRANSLATED', true);
    expect(requests.peak()).toBeLessThanOrEqual(4);
    expect(store.ids().size).toBe(1_400);
  });

  it('does not partially select pages when one request fails', () => {
    const existing = chapter(9_000);
    const list = vi.fn((_novel: unknown, pageNumber: unknown) =>
      Number(pageNumber) === 1
        ? throwError(() => new ApiEnvelopeError(null, 'page failed', 500, null))
        : of(page([chapter(Number(pageNumber) + 1)], Number(pageNumber), 3)),
    );
    const store = setup(list);
    store.set([existing], true);

    store.selectAllUntranslated('novel-1');
    expect([...store.ids()]).toEqual([existing.chapterId]);
    expect(store.error()).toContain('page failed');
    expect(store.selectingAll()).toBe(false);
  });

  it('ignores a second select-all click while pages are loading', () => {
    const response = new Subject<ReturnType<typeof page>>();
    const list = vi.fn(() => response);
    const store = setup(list);

    store.selectAllUntranslated('novel-1');
    store.selectAllUntranslated('novel-1');

    expect(list).toHaveBeenCalledTimes(1);
    response.next(page([chapter(1)], 0, 1));
    response.complete();
  });
});
