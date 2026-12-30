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

  it('shows the active workflow step', () => {
    const { host } = setup({
      reading: {
        ...reading,
        running: true,
        stepName: 'Review block',
      },
    });

    expect(host.textContent).toContain('Review block');
  });

  it('does not render a memory menu', () => {
    const { host } = setup({
      reading: { ...reading, memory: [{ step: 'CONTEXT', status: 'DONE' }] },
    });

    expect(host.querySelector('.nt-memory')).toBeNull();
  });

  it('shows one terms rerun button for a completed chapter with failed terms and emits resumeMemory', () => {
    const { fixture, host } = setup({
      canExecute: true,
      reading: { ...reading, memory: [{ step: 'TERMS', status: 'FAILED' }] },
    });
    const resumed: boolean[] = [];
    fixture.componentInstance.resumeMemory.subscribe(() => resumed.push(true));
    const rerunButtons = Array.from(host.querySelectorAll('button')).filter((button) =>
      button.textContent?.includes('Chạy lại thuật ngữ và tóm tắt'),
    );

    expect(rerunButtons).toHaveLength(1);
    rerunButtons[0]?.click();
    expect(resumed).toEqual([true]);
  });

  it.each([
    ['without permission', { canExecute: false }],
    ['while running', { canExecute: true, reading: { ...reading, running: true } }],
    ['while queued', { canExecute: true, reading: { ...reading, queued: true } }],
    [
      'while a step is running',
      { canExecute: true, reading: { ...reading, memory: [{ step: 'TERMS', status: 'RUNNING' }] } },
    ],
    ['before the chapter passed', { canExecute: true, reading: { ...reading, memory: null } }],
    [
      'after terms completed',
      { canExecute: true, reading: { ...reading, memory: [{ step: 'TERMS', status: 'DONE' }] } },
    ],
  ])('hides the terms rerun button %s', (_reason, overrides) => {
    const { host } = setup({
      reading: { ...reading, memory: [{ step: 'TERMS', status: 'FAILED' }] },
      ...overrides,
    });

    expect(host.textContent).not.toContain('Chạy lại thuật ngữ và tóm tắt');
  });

  it.each([
    ['terms never ran', [{ step: 'TERMS', status: 'WAITING' }]],
    ['an old-flow step failed', [{ step: 'CONTEXT', status: 'FAILED' }]],
  ])('offers the rerun when %s', (_reason, memory) => {
    const { host } = setup({ canExecute: true, reading: { ...reading, memory } });

    expect(host.textContent).toContain('Chạy lại thuật ngữ và tóm tắt');
  });
});
