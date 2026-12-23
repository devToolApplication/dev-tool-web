import { TestBed } from '@angular/core/testing';
import { ChapterTableComponent } from './chapter-table.component';
import { NovelTranslateModule } from '../../../../novel-translate.module';
import { TranslationPipelineStore } from '../../../../stores/translation-pipeline.store';

const store = { error: () => null, pipeline: () => null, isTriggering: () => false, queuedNotice: () => false };

const page = { page: 0, size: 20, totalElements: 0 };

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
});
