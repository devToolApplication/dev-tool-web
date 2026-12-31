import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { GenreApiService } from '../../api/genre-api.service';
import { PermissionService } from '@core/auth/permission.service';
import { NovelsApiService } from '../../api/novels-api.service';
import { toNovelRow } from '../../models/novel.mapper';
import { NovelTranslateModule } from '../../novel-translate.module';
import { NovelListPage } from './novel-list.page';

const novel = toNovelRow({
  id: 'n1',
  title: 'T',
  sourceLanguage: 'zh-CN',
  targetLanguage: 'vi',
  genreIds: ['g1'],
  chapterCount: 5,
  statusCounts: { QA_PASSED: 2, APPROVED: 1, NEEDS_REVIEW: 2 },
});

const calm = toNovelRow({
  id: 'n2',
  title: 'Bụi Hoang',
  sourceLanguage: 'zh-CN',
  targetLanguage: 'vi',
  chapterCount: 3,
  statusCounts: {},
});

function setup(novels = [novel]) {
  TestBed.resetTestingModule();
  TestBed.configureTestingModule({
    imports: [NovelTranslateModule],
    providers: [
      provideRouter([]),
      { provide: NovelsApiService, useValue: { list: () => of(novels) } },
      { provide: GenreApiService, useValue: { list: () => of([{ id: 'g1', name: 'Tiên hiệp' }]) } },
      { provide: PermissionService, useValue: { has: () => true } },
    ],
  });
  const fixture = TestBed.createComponent(NovelListPage);
  fixture.detectChanges();
  return fixture;
}

describe('NovelListPage', () => {
  it('shows how far each novel is, its genre and how many chapters need review', () => {
    const text = (setup().nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('3/5');
    expect(text).toContain('2 chương cần xem');
    expect(text).toContain('Trung → Việt');
    expect(text).toContain('Tiên hiệp');
    expect(text).not.toContain('UNKNOWN');
  });

  it('finds a novel by title and can show only those that need review', () => {
    const fixture = setup([novel, calm]);
    const host = fixture.nativeElement as HTMLElement;
    const titles = () =>
      Array.from(host.querySelectorAll('.nt-card__title'), (el) => el.textContent?.trim());
    const input = host.querySelector<HTMLInputElement>('.nt-find input')!;
    const type = (value: string) => {
      input.value = value;
      input.dispatchEvent(new Event('input'));
      fixture.detectChanges();
    };
    type('hoang');
    expect(titles()).toEqual(['Bụi Hoang']);
    type('');
    host.querySelectorAll<HTMLButtonElement>('app-quick-filters button')[1].click();
    fixture.detectChanges();
    expect(titles()).toEqual(['T']);
    expect(host.querySelector('app-quick-filters')?.textContent).toContain('Cần duyệt');
    expect(host.querySelector('app-quick-filters')?.textContent).toContain('1');
  });

  it('keeps the source search button on the novel list', () => {
    const fixture = setup();
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate');
    const button = (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('app-button button');

    button?.click();
    expect(button).not.toBeNull();
    expect(navigate).toHaveBeenCalledWith(['/novel-translate/source-search']);
  });
});
