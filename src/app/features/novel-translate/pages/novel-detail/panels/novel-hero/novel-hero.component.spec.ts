import { TestBed } from '@angular/core/testing';
import { NovelHeroComponent } from './novel-hero.component';
import { NovelTranslateModule } from '../../../../novel-translate.module';

const novel = { title: 'Truyện A', sourceLanguage: 'zh', targetLanguage: 'vi', author: 'B' };
const progress = { done: 1, review: 0, running: 0, pending: 2, total: 3 };

describe('NovelHeroComponent', () => {
  const setup = (overrides: Record<string, unknown> = {}) => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ imports: [NovelTranslateModule] });
    const fixture = TestBed.createComponent(NovelHeroComponent);
    for (const [key, value] of Object.entries({ ...{ novel, progress, canExecute: true }, ...overrides })) {
      fixture.componentRef.setInput(key, value);
    }
    fixture.detectChanges();
    return { fixture, host: fixture.nativeElement as HTMLElement };
  };

  it('khoá nút dịch tiếp khi không còn chương chờ', () => {
    const button = (pending: number) =>
      setup({ progress: { ...progress, pending } }).host.querySelector<HTMLButtonElement>(
        '.nt-head__next button',
      )!;
    expect(button(2).disabled).toBe(false);
    expect(button(0).disabled).toBe(true);
  });
});
