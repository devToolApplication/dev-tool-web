import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { describe, expect, it } from 'vitest';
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

function setup() {
  TestBed.resetTestingModule();
  TestBed.configureTestingModule({
    imports: [NovelTranslateModule],
    providers: [
      provideRouter([]),
      { provide: NovelsApiService, useValue: { list: () => of([novel]) } },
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
});
