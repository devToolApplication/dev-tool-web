import { TestBed } from '@angular/core/testing';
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
});
