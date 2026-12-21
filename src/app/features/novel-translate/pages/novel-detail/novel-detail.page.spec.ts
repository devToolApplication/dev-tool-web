import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { describe, expect, it } from 'vitest';
import { PermissionService } from '@core/auth/permission.service';
import { Button } from '@shared/ui/primitives/button/button';
import { NovelsApiService } from '../../api/novels-api.service';
import { TranslationPipelineApiService } from '../../api/translation-pipeline-api.service';
import { NovelTranslateModule } from '../../novel-translate.module';
import { NovelDetailPage } from './novel-detail.page';

function setup(canExecute: boolean): ComponentFixture<NovelDetailPage> {
  TestBed.resetTestingModule();
  TestBed.configureTestingModule({
    imports: [NovelTranslateModule],
    providers: [
      provideRouter([]),
      { provide: NovelsApiService, useValue: { listChapters: () => of([{ novelId: 'n1', chapterId: '000001', title: 'C1', segmentCount: 1 }]) } },
      { provide: TranslationPipelineApiService, useValue: { translate: () => of({ pipelineId: 'p1' }), getStatus: () => of({ pipelineId: 'p1', jobs: [] }) } },
      { provide: PermissionService, useValue: { has: (p: string) => canExecute && p === 'NOVEL_TRANSLATE_EXECUTE' } },
      { provide: ActivatedRoute, useValue: { snapshot: { paramMap: convertToParamMap({ novelId: 'n1' }) } } },
    ],
  });
  const fixture = TestBed.createComponent(NovelDetailPage);
  fixture.detectChanges();
  return fixture;
}

function translateButtons(fixture: ComponentFixture<NovelDetailPage>) {
  return fixture.debugElement.queryAll(By.directive(Button)).filter((de) => (de.componentInstance as Button).label === 'novelTranslate.chapters.translate');
}

describe('NovelDetailPage', () => {
  it('does not render the translate button when the user lacks NOVEL_TRANSLATE_EXECUTE', () => {
    const fixture = setup(false);
    expect(translateButtons(fixture)).toHaveLength(0);
  });

  it('renders the translate button when the user has NOVEL_TRANSLATE_EXECUTE', () => {
    const fixture = setup(true);
    expect(translateButtons(fixture)).toHaveLength(1);
  });
});
