import { TestBed } from '@angular/core/testing';
import { ReadingIssuesComponent } from './reading-issues.component';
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

describe('ReadingIssuesComponent', () => {
  const setup = (overrides: Record<string, unknown> = {}) => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ imports: [NovelTranslateModule] });
    const fixture = TestBed.createComponent(ReadingIssuesComponent);
    for (const [key, value] of Object.entries({ ...{ reading, novelId: 'n', chapterId: 'c' }, ...overrides })) {
      fixture.componentRef.setInput(key, value);
    }
    fixture.detectChanges();
    return { fixture, host: fixture.nativeElement as HTMLElement };
  };

  it('chỉ thành bảng trượt khi được mở', () => {
    expect(setup().host.querySelector('.nt-panel--open')).toBeNull();
    expect(setup({ open: true }).host.querySelector('.nt-panel--open')).not.toBeNull();
  });
});
