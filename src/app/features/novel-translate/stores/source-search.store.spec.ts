import { TestBed } from '@angular/core/testing';
import { Observable, of, Subject, throwError } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { NovelsApiService } from '../api/novels-api.service';
import { SourceDiscoveryApiService } from '../api/source-discovery-api.service';
import type { NovelRow } from '../models/novel.model';
import type { SourceBookRow } from '../models/source-book.model';
import { SourceSearchStore } from './source-search.store';

const row = (bookPath: string): SourceBookRow => ({
  originalTitle: bookPath,
  translatedTitle: bookPath,
  author: 'A',
  bookPath,
  latestChapterTitle: 'c',
  wordCount: '1K',
  updatedAt: '26-01-01',
  status: 'ongoing',
});

function setup(
  api: Partial<Record<keyof SourceDiscoveryApiService, unknown>>,
  novelsApi: Partial<Record<keyof NovelsApiService, unknown>> = {
    list: vi.fn().mockReturnValue(of([])),
  },
) {
  TestBed.configureTestingModule({
    providers: [
      SourceSearchStore,
      {
        provide: SourceDiscoveryApiService,
        useValue: { detail: () => of({ category: '', intro: '' }), details: () => of(), ...api },
      },
      { provide: NovelsApiService, useValue: novelsApi },
    ],
  });
  return { store: TestBed.inject(SourceSearchStore) };
}

describe('SourceSearchStore', () => {
  it('search() updates rows on success', () => {
    const { store } = setup({ search: vi.fn().mockReturnValue(of([row('10/1')])) });
    store.search('title', 'kw');
    expect(store.rows()).toEqual([row('10/1')]);
    expect(store.loading()).toBe(false);
    expect(store.error()).toBeNull();
  });

  it('browse() sets error and clears rows on failure', () => {
    const { store } = setup({
      browse: vi.fn().mockReturnValue(throwError(() => new Error('boom'))),
    });
    store.browse({});
    expect(store.rows()).toEqual([]);
    expect(store.error()).toBeTruthy();
    expect(store.loading()).toBe(false);
  });

  it('loads one batch of missing details and ignores failed detail lines', () => {
    const details = vi.fn().mockReturnValue(of(
      { bookPath: '10/1', detail: { category: 'C', intro: 'I' } },
      { bookPath: '10/2', detail: null },
    ));
    const { store } = setup({ browse: vi.fn().mockReturnValue(of([row('10/1'), row('10/2')])), details });
    store.browse({});
    expect(details).toHaveBeenCalledOnce();
    expect(details).toHaveBeenCalledWith(['10/1', '10/2']);
    expect(store.details().get('10/1')).toEqual({ category: 'C', intro: 'I' });
    expect(store.details().has('10/2')).toBe(false);
  });

  it('loadMore appends unique rows from the next page with the same filters', () => {
    const initial = Array.from({ length: 30 }, (_, i) => row(`1/${i}`));
    const browse = vi
      .fn()
      .mockReturnValueOnce(of(initial))
      .mockReturnValueOnce(of([row('1/29'), row('2/1'), row('2/1')]));
    const { store } = setup({ browse, details: vi.fn().mockReturnValue(of()) });
    store.browse({ genre: 2, status: 'ongoing' });
    expect(store.hasMore()).toBe(true);
    store.loadMore();
    expect(browse).toHaveBeenLastCalledWith({ genre: 2, status: 'ongoing', page: 2 });
    expect(store.rows()).toHaveLength(31);
    expect(store.hasMore()).toBe(false);
  });

  it('loadMore prevents duplicates and keeps current rows on failure', () => {
    const pending = new Subject<SourceBookRow[]>();
    const browse = vi.fn().mockReturnValueOnce(of(Array.from({ length: 30 }, (_, i) => row(`1/${i}`)))).mockReturnValue(pending);
    const { store } = setup({ browse, details: vi.fn().mockReturnValue(of()) });
    store.browse({});
    store.loadMore();
    store.loadMore();
    expect(browse).toHaveBeenCalledTimes(2);
    pending.error(new Error('failed'));
    expect(store.rows()).toHaveLength(30);
    expect(store.moreError()).toBeTruthy();
    expect(store.loadingMore()).toBe(false);
  });

  it('search cancels an active loadMore request and disables pagination', () => {
    let cancelled = false;
    const browse = vi.fn()
      .mockReturnValueOnce(of(Array.from({ length: 30 }, (_, i) => row(`1/${i}`))))
      .mockReturnValueOnce(new Observable<SourceBookRow[]>(() => () => { cancelled = true; }));
    const { store } = setup({ browse, search: vi.fn().mockReturnValue(of([])), details: vi.fn().mockReturnValue(of()) });
    store.browse({});
    store.loadMore();
    store.search('title', 'new');
    expect(cancelled).toBe(true);
    expect(store.hasMore()).toBe(false);
    expect(store.loadingMore()).toBe(false);
  });

  it('track() adds the bookPath to tracked once attach() succeeds', () => {
    const { store } = setup({
      search: vi.fn().mockReturnValue(of([row('10/1')])),
      attach: vi.fn().mockReturnValue(of({ novelId: 'n1' })),
    });
    store.search('title', 'kw');
    store.track(row('10/1'));
    expect(store.tracking()).toBeNull();
    expect(store.tracked().has('10/1')).toBe(true);
  });

  it("track() failure sets trackError, not error, and leaves the row's tracked state untouched", () => {
    const { store } = setup({
      search: vi.fn().mockReturnValue(of([row('10/1')])),
      attach: vi.fn().mockReturnValue(throwError(() => new Error('boom'))),
    });
    store.search('title', 'kw');
    store.track(row('10/1'));
    expect(store.trackError()).toBeTruthy();
    expect(store.error()).toBeNull();
    expect(store.rows()).toEqual([row('10/1')]);
    expect(store.tracking()).toBeNull();
    expect(store.tracked().has('10/1')).toBe(false);
  });

  it('loadTracked() seeds tracked from novels that already have a source, so the state survives a reload', () => {
    const novel = (id: string, sourceBookPath?: string): NovelRow => ({
      id,
      title: id,
      sourceLanguage: 'zh-CN',
      targetLanguage: 'vi',
      genre: '',
      genreIds: [],
      chapterCount: 0,
      rightsStatus: 'UNKNOWN',
      statusCounts: {
        NOT_TRANSLATED: 0,
        TRANSLATING: 0,
        NEEDS_REVIEW: 0,
        QA_PASSED: 0,
        APPROVED: 0,
      },
      sourceBookPath,
    });
    const { store } = setup(
      {},
      {
        list: vi
          .fn()
          .mockReturnValue(of([novel('n1', '10/1'), novel('n2', undefined), novel('n3', '20/2')])),
      },
    );
    store.loadTracked();
    expect(store.tracked().has('10/1')).toBe(true);
    expect(store.tracked().has('20/2')).toBe(true);
    expect(store.tracked().size).toBe(2);
  });
});
