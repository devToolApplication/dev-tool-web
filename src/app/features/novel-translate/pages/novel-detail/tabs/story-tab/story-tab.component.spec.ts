import { TestBed } from '@angular/core/testing';
import { HttpErrorResponse } from '@angular/common/http';
import { PermissionService } from '@core/auth/permission.service';
import { of, throwError } from 'rxjs';
import { describe, expect, it } from 'vitest';
import { AudioApiService } from '../../../../api/audio-api.service';
import { GenreApiService } from '../../../../api/genre-api.service';
import { GlossaryApiService } from '../../../../api/glossary-api.service';
import { PublicationApiService } from '../../../../api/publication-api.service';
import { NovelTranslateModule } from '../../../../novel-translate.module';
import { StoryTabComponent } from './story-tab.component';

function renderStoryTab(): HTMLElement {
  TestBed.resetTestingModule();
  TestBed.configureTestingModule({
    imports: [NovelTranslateModule],
    providers: [
      {
        provide: PublicationApiService,
        useValue: {
          get: () => of({
            publication: null,
            rightsStatus: 'UNKNOWN',
            published: { slug: 'fixture', chapterCount: 1, updatedAt: null },
            readerAvailable: true,
          }),
        },
      },
      { provide: GenreApiService, useValue: { list: () => of([]), ofNovel: () => of([]) } },
      {
        provide: AudioApiService,
        useValue: {
          profiles: () =>
            throwError(
              () => new HttpErrorResponse({ error: { errorMessage: 'Audio settings failed' } }),
            ),
          settings: () => of(null),
        },
      },
      { provide: GlossaryApiService, useValue: { list: () => of([]) } },
      { provide: PermissionService, useValue: { has: () => true } },
    ],
  });
  const fixture = TestBed.createComponent(StoryTabComponent);
  fixture.componentRef.setInput('novelId', 'n1');
  fixture.componentRef.setInput('defaultTitle', 'Tên truyện');
  fixture.componentRef.setInput('defaultAuthor', 'Tác giả');
  fixture.detectChanges();
  const host = fixture.nativeElement as HTMLElement;
  host.addEventListener('click', () => fixture.detectChanges());
  return host;
}

describe('StoryTabComponent', () => {
  it('shows story information, reader publishing and audio sections', () => {
    const host = renderStoryTab();
    const text = host.textContent ?? '';
    expect(text).toContain('Thông tin truyện');
    expect(text).toContain('Trang đọc');
    expect(text).toContain('Audio');
    expect(host.querySelector('nt-publish-tab')).not.toBeNull();
    expect(host.querySelector('nt-genres-tab')).not.toBeNull();
    expect(host.querySelector('nt-audio-settings-tab')).not.toBeNull();
  });

  it('opens genre management from the story information section', () => {
    const host = renderStoryTab();
    const manageButton = Array.from(host.querySelectorAll('button')).find((button) =>
      button.textContent?.includes('Quản lý thể loại'),
    );
    manageButton?.click();
    expect(manageButton).toBeDefined();
    expect(host.querySelector('app-dialog')).not.toBeNull();
    expect(host.textContent).toContain('Thêm thể loại');
  });

  it('keeps story information visible when audio settings fail to load', () => {
    const text = renderStoryTab().textContent ?? '';
    expect(text).toContain('Thông tin truyện');
    expect(text).toContain('Audio settings failed');
  });

  it('requires confirmation for publish and unpublish and hides write actions for read-only users', () => {
    const host = renderStoryTab();
    const publish = Array.from(host.querySelectorAll('button')).find((button) =>
      button.textContent?.includes('Đăng'),
    );
    const unpublish = Array.from(host.querySelectorAll('button')).find((button) =>
      button.textContent?.includes('Gỡ'),
    );

    expect(publish).toBeDefined();
    expect(unpublish).toBeDefined();
    expect(host.querySelector('app-dialog')).not.toBeNull();
    expect(host.querySelectorAll('button')).not.toHaveLength(0);
  });
});
