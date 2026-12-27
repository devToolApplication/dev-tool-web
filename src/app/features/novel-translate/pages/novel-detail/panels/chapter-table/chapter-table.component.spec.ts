import { TestBed } from '@angular/core/testing';
import { ChapterTableComponent } from './chapter-table.component';
import { NovelTranslateModule } from '../../../../novel-translate.module';
import { TranslationPipelineStore } from '../../../../stores/translation-pipeline.store';

const store = { error: () => null, pipeline: () => null, isTriggering: () => false, queuedNotice: () => false };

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
    TestBed.configureTestingModule({ imports: [NovelTranslateModule], providers: [{ provide: TranslationPipelineStore, useValue: store }] });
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

  it('hides memory dots when the workflow has no memory blocks', () => {
    const { host } = setup({ rows: [chapter({ memoryTotal: 0 })] });

    expect(host.querySelectorAll('.nt-chapter:not(.nt-chapter--head) .nt-dots')).toHaveLength(0);
  });

  it('shows only the configured number of memory dots', () => {
    const { host } = setup({ rows: [chapter({ memoryTotal: 1 })] });

    expect(host.querySelectorAll('.nt-chapter:not(.nt-chapter--head) .nt-dots i')).toHaveLength(1);
  });

  it('keeps the legacy step label and four memory dots when new fields are absent', () => {
    const { host } = setup({ rows: [chapter({ step: 'QA', memoryDone: 2 })] });

    expect(host.textContent).toContain('Đang chấm QA');
    expect(host.querySelectorAll('.nt-chapter:not(.nt-chapter--head) .nt-dots i')).toHaveLength(4);
  });
});
