import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { Button } from '@shared/ui/primitives/button/button';
import { ChapterTableComponent } from './chapter-table.component';
import { NovelTranslateModule } from '../../../../novel-translate.module';
import { TranslationPipelineStore } from '../../../../stores/translation-pipeline.store';

const store = {
  error: () => null,
  pipeline: () => null,
  isTriggering: () => false,
  queuedNotice: () => false,
  waitingActionChapterId: () => null,
};

const page = { page: 0, size: 20, totalElements: 0 };
const chapter = (overrides: Record<string, unknown> = {}) => ({
  chapterId: 'c1',
  title: 'Chapter one',
  position: 1,
  segmentCount: 1,
  state: 'TRANSLATING',
  issueCount: 0,
  hasTranslation: false,
  ...overrides,
});

describe('ChapterTableComponent', () => {
  const setup = (overrides: Record<string, unknown> = {}) => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      imports: [NovelTranslateModule],
      providers: [{ provide: TranslationPipelineStore, useValue: store }],
    });
    const fixture = TestBed.createComponent(ChapterTableComponent);
    for (const [key, value] of Object.entries({ ...{ rows: [], page }, ...overrides })) {
      fixture.componentRef.setInput(key, value);
    }
    fixture.detectChanges();
    return { fixture, host: fixture.nativeElement as HTMLElement };
  };

  it('phát số chương đã gõ khi gửi ô tìm', () => {
    const { fixture, host } = setup();
    const jumps: number[] = [];
    fixture.componentInstance.jump.subscribe((n) => jumps.push(n));
    const input = host.querySelector<HTMLInputElement>('.nt-jump input')!;
    input.value = '12';
    input.dispatchEvent(new Event('input'));
    host.querySelector('.nt-jump')!.dispatchEvent(new Event('submit'));
    expect(jumps).toEqual([12]);
  });

  it('shows the workflow block name instead of the fixed step label', () => {
    const name = 'Kiểm tra bản dịch bằng quy trình riêng';
    const { host } = setup({ rows: [chapter({ step: 'QA', stepName: name })] });

    expect(host.textContent).toContain(name);
    expect(host.textContent).not.toContain('novelTranslate.chapters.step.QA');
  });

  it('removes the memory column and progress dots', () => {
    const { host } = setup({ rows: [chapter()] });
    const header = host.querySelector('.nt-chapter--head');
    const row = host.querySelector('.nt-chapter:not(.nt-chapter--head)');

    expect(header?.textContent).not.toContain('Ghi nhớ');
    expect(row?.querySelector('.nt-dots')).toBeNull();
    expect(row?.textContent).not.toContain('Ghi nhớ');
    expect(header?.children).toHaveLength(5);
    expect(row?.children).toHaveLength(5);
  });

  it('shows the wait step and retry time with actions for a waiting chapter', () => {
    const waiting = {
      stepName: 'Chấm',
      reason: 'MODEL_UNAVAILABLE',
      until: '2030-01-02T14:30:00.000Z',
    };
    const { fixture, host } = setup({
      canExecute: true,
      rows: [chapter({ waiting })],
    });
    const retryEvents: string[] = [];
    const stopEvents: string[] = [];
    fixture.componentInstance.waitingRetry.subscribe((row) => retryEvents.push(row.chapterId));
    fixture.componentInstance.waitingStop.subscribe((row) => stopEvents.push(row.chapterId));

    expect(host.textContent).toContain('Chờ model');
    expect(host.textContent).toContain('Chấm');
    expect(host.textContent).toContain('14:30');
    expect(host.textContent).toContain('Thử ngay');
    expect(host.textContent).toContain('Dừng chờ');

    const buttons = fixture.debugElement.queryAll(By.directive(Button));
    buttons
      .find((button) => button.componentInstance.label === 'novelTranslate.waiting.retry')
      ?.componentInstance.buttonClick.emit();
    buttons
      .find((button) => button.componentInstance.label === 'novelTranslate.waiting.stop')
      ?.componentInstance.buttonClick.emit();
    expect(retryEvents).toEqual(['c1']);
    expect(stopEvents).toEqual(['c1']);
  });

  it('shows no scheduled time when a waiting chapter has no retry time', () => {
    const { host } = setup({
      rows: [chapter({ waiting: { stepName: 'Dịch', reason: 'AI_RETRY', until: null } })],
    });

    expect(host.textContent).toContain('Đang chờ thử lại');
    expect(host.textContent).toContain('Dịch');
    expect(host.textContent).not.toContain('thử lại lúc');
  });

  it('shows run history only for chapters whose state is not NOT_TRANSLATED', () => {
    const { fixture, host } = setup({
      rows: [chapter({ state: 'NOT_TRANSLATED' }), chapter({ chapterId: 'c2', state: 'TRANSLATING' })],
    });
    const historyButtons = fixture.debugElement
      .queryAll(By.directive(Button))
      .filter((button) => button.componentInstance.ariaLabel === 'novelTranslate.runHistory.open');
    const selected: string[] = [];
    fixture.componentInstance.history.subscribe((row) => selected.push(row.chapterId));

    expect(historyButtons).toHaveLength(1);
    historyButtons[0]?.componentInstance.buttonClick.emit();
    expect(selected).toEqual(['c2']);
    expect(host.querySelectorAll('.nt-chapter')).toHaveLength(3);
  });
});
