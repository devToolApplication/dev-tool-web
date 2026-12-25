import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { PermissionService } from '@core/auth/permission.service';
import { NovelsApiService } from '../../api/novels-api.service';
import { SourceDiscoveryApiService } from '../../api/source-discovery-api.service';
import { NovelTranslateModule } from '../../novel-translate.module';
import { SourceSearchPage } from './source-search.page';

const book = {
  originalTitle: '万古',
  translatedTitle: 'Vạn Cổ',
  author: 'A',
  bookPath: '1/2',
  latestChapterTitle: 'c',
  wordCount: '1K',
  updatedAt: '26-01-01',
  status: 'ongoing',
};

function setup(browseRows = [book]) {
  const api = {
    browse: vi.fn(() => of(browseRows)),
    search: vi.fn(() => of([book])),
    detail: vi.fn(() => of({ category: 'Huyền huyễn', intro: 'Một câu chuyện.' })),
    details: vi.fn(() => of({ bookPath: '1/2', detail: { category: 'Huyền huyễn', intro: 'Một câu chuyện.' } })),
    attach: vi.fn(() => of({ novelId: 'n' })),
  };
  TestBed.resetTestingModule();
  TestBed.configureTestingModule({
    imports: [NovelTranslateModule],
    providers: [
      provideRouter([]),
      { provide: SourceDiscoveryApiService, useValue: api },
      { provide: NovelsApiService, useValue: { list: () => of([]) } },
      { provide: PermissionService, useValue: { has: () => true } },
    ],
  });
  const fixture = TestBed.createComponent(SourceSearchPage);
  fixture.detectChanges();
  return { fixture, api, host: fixture.nativeElement as HTMLElement };
}

describe('SourceSearchPage', () => {
  it('shows each book with its category and introduction', () => {
    const { host, api } = setup();
    expect(api.details).toHaveBeenCalledWith(['1/2']);
    expect(host.textContent).toContain('Vạn Cổ');
    expect(host.textContent).toContain('Huyền huyễn');
    expect(host.textContent).toContain('Một câu chuyện.');
  });

  it('keeps what it knows about a book when tracking it', () => {
    const { fixture, api } = setup();
    fixture.componentInstance['onTrack'](fixture.componentInstance['store'].rows()[0]);
    expect(api.attach).toHaveBeenCalledWith(
      null,
      expect.objectContaining({ author: 'A', category: 'Huyền huyễn', intro: 'Một câu chuyện.' }),
    );
  });

  it('turns the browse filters off while searching by keyword', () => {
    const { fixture, host, api } = setup();
    fixture.componentInstance['keyword'].set('万');
    fixture.componentInstance['reload']();
    fixture.detectChanges();
    expect(api.search).toHaveBeenCalledWith('title', '万');
    expect(host.querySelector('app-list-toolbar app-button button')?.hasAttribute('disabled')).toBe(true);
    const genreButton = host.querySelector('app-quick-filters button');
    expect(genreButton?.getAttribute('aria-disabled')).toBe('true');
    const browseCalls = api.browse.mock.calls.length;
    fixture.componentInstance['onGenrePicked']('2');
    fixture.componentInstance['onFilterChange']({ status: 'completed', sort: 'wordCount' });
    expect(api.browse).toHaveBeenCalledTimes(browseCalls);
  });

  it('shows load-more action when the store has another browse page', () => {
    const { fixture, host, api } = setup(Array.from({ length: 30 }, (_, i) => ({ ...book, bookPath: `1/${i}` })));
    const store = fixture.componentInstance['store'];
    const loadMore = vi.spyOn(store, 'loadMore');
    fixture.detectChanges();
    const button = host.querySelector<HTMLButtonElement>('[data-testid="nt-load-more"] button');
    expect(button).toBeTruthy();
    button?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(loadMore).toHaveBeenCalledOnce();
    expect(api.browse).toHaveBeenCalledTimes(2);
  });

  it('shows search limit guidance for 30 keyword results and hides load-more', () => {
    const { fixture, host, api } = setup();
    api.search.mockReturnValue(of(Array.from({ length: 30 }, (_, i) => ({ ...book, bookPath: `1/${i}` }))));
    fixture.componentInstance['keyword'].set('万');
    fixture.componentInstance['reload']();
    fixture.detectChanges();
    expect(host.textContent).toContain('Chỉ xem được 30 kết quả đầu, hãy gõ tên cụ thể hơn');
    expect(host.querySelector('[data-testid="nt-load-more"]')).toBeNull();
  });
});
