import { TestBed } from '@angular/core/testing';
import { I18nService } from '@core/i18n/i18n.service';
import { ReadingToolbarComponent } from './reading-toolbar.component';
import { NovelTranslateModule } from '../../../../novel-translate.module';

const reading = {
  title: 'Chương 1: Tên',
  state: 'QA_PASSED',
  running: false,
  approval: null,
  prevChapterId: null,
  nextChapterId: '2.html',
  segments: [{ id: 's1', source: 'a', translated: 'một', issues: [] }],
  otherIssues: [],
  notes: [],
};

describe('ReadingToolbarComponent', () => {
  const setup = (overrides: Record<string, unknown> = {}) => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ imports: [NovelTranslateModule] });
    const fixture = TestBed.createComponent(ReadingToolbarComponent);
    for (const [key, value] of Object.entries({ ...{ reading }, ...overrides })) {
      fixture.componentRef.setInput(key, value);
    }
    fixture.detectChanges();
    return { fixture, host: fixture.nativeElement as HTMLElement };
  };

  it('rút gọn tên chương và phát chương kế', () => {
    const { fixture, host } = setup();
    const opened: string[] = [];
    fixture.componentInstance.openChapter.subscribe((id) => opened.push(id));
    expect(host.querySelector('.nt-bar__title')!.textContent).toBe('Chương 1');
    host.querySelector<HTMLButtonElement>('button[aria-label="Chương sau"]')!.click();
    expect(opened).toEqual(['2.html']);
  });

  it('shows the active workflow step and localized memory block names', () => {
    const { fixture, host } = setup({
      reading: {
        ...reading,
        running: true,
        stepName: 'Review block',
        memory: [
          { step: 'CONTEXT', status: 'DONE', name: { vi: 'Bối cảnh riêng', en: 'Custom context' } },
        ],
      },
    });
    const i18n = TestBed.inject(I18nService);

    expect(host.textContent).toContain('Review block');
    expect(host.textContent).toContain('Bối cảnh riêng');

    i18n.setLanguage('en');
    fixture.detectChanges();
    expect(host.textContent).toContain('Custom context');
    i18n.setLanguage('vi');
  });

  it('hides the memory menu when the workflow has no memory blocks', () => {
    const { host } = setup({ reading: { ...reading, memory: [] } });

    expect(host.querySelector('.nt-memory')).toBeNull();
  });
});
