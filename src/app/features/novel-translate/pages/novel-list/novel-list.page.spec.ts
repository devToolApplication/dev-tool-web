import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { describe, expect, it } from 'vitest';
import { PermissionService } from '@core/auth/permission.service';
import { NovelsApiService } from '../../api/novels-api.service';
import { toNovelRow } from '../../models/novel.mapper';
import type { NovelRow } from '../../models/novel.model';
import { NovelTranslateModule } from '../../novel-translate.module';
import { NovelListPage } from './novel-list.page';

const novel = toNovelRow({ id: 'n1', title: 'T', chapterCount: 5, statusCounts: { QA_PASSED: 2, APPROVED: 1, NEEDS_REVIEW: 2 } });

function setup() {
  TestBed.resetTestingModule();
  TestBed.configureTestingModule({
    imports: [NovelTranslateModule],
    providers: [
      provideRouter([]),
      { provide: NovelsApiService, useValue: { list: () => of([novel]) } },
      { provide: PermissionService, useValue: { has: () => true } },
    ],
  });
  const fixture = TestBed.createComponent(NovelListPage);
  fixture.detectChanges();
  return fixture;
}

describe('NovelListPage', () => {
  it('shows how far each novel is and how many chapters need review', () => {
    const fixture = setup();
    const columns = fixture.componentInstance['config'].columns;
    const translated = columns.find((c) => c.key === 'translated')!;
    const review = columns.find((c) => c.key === 'needsReview')!;

    expect(translated.value!(novel)).toBe('3/5');
    expect(review.value!(novel)).toBe(2);
    expect(review.tone!(novel)).toBe('warning');
    expect(review.tone!({ ...novel, statusCounts: { ...novel.statusCounts, NEEDS_REVIEW: 0 } } as NovelRow)).toBeNull();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('3/5');
  });
});
