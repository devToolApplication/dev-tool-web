import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { SourceDiscoveryApiService } from '../api/source-discovery-api.service';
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

function setup(api: Partial<Record<keyof SourceDiscoveryApiService, unknown>>) {
  TestBed.configureTestingModule({ providers: [SourceSearchStore, { provide: SourceDiscoveryApiService, useValue: api }] });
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
    const { store } = setup({ browse: vi.fn().mockReturnValue(throwError(() => new Error('boom'))) });
    store.browse({});
    expect(store.rows()).toEqual([]);
    expect(store.error()).toBeTruthy();
    expect(store.loading()).toBe(false);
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
});
