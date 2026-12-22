import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { describe, expect, it } from 'vitest';
import { PermissionService } from '@core/auth/permission.service';
import { GenreApiService } from '../../api/genre-api.service';
import { GlossaryApiService } from '../../api/glossary-api.service';
import { MemoryApiService } from '../../api/memory-api.service';
import { NovelTranslateModule } from '../../novel-translate.module';
import { dom } from '../../testing/dom';
import { ContextPage } from './context.page';

describe('ContextPage', () => {
  it('has a tab each for terms, memory and genres', () => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      imports: [NovelTranslateModule],
      providers: [
        provideRouter([]),
        { provide: GlossaryApiService, useValue: { list: () => of([]) } },
        { provide: MemoryApiService, useValue: { list: () => of({ entities: [], totalElements: 0 }) } },
        { provide: GenreApiService, useValue: { list: () => of([]), ofNovel: () => of([]) } },
        { provide: PermissionService, useValue: { has: () => true } },
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: convertToParamMap({ novelId: 'n1' }) } } },
      ],
    });
    const { click, text, settle } = dom(TestBed.createComponent(ContextPage));
    settle();
    expect(text()).toContain('Context truyện');
    expect(text()).toContain('Thêm thuật ngữ');
    click('Ghi nhớ');
    expect(text()).toContain('Chưa có thông tin nào được ghi nhớ.');
    click('Thể loại');
    expect(text()).toContain('Thêm thể loại');
  });
});
