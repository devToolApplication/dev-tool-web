import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PermissionService } from '@core/auth/permission.service';
import { StyleGuideApiService } from '../../api/style-guide-api.service';
import { NovelTranslateModule } from '../../novel-translate.module';
import { dom } from '../../testing/dom';
import { StyleSuggestionComponent } from './style-suggestion.component';

type SuggestionState = {
  id?: string;
  status?: 'RUNNING' | 'READY' | 'FAILED';
  guide?: string;
  items?: { name: string; content: string }[];
  samples?: { segmentId: string; source: string; current?: string; translation: string }[];
  error?: string;
  translatedChapters: number;
};

const ready: SuggestionState = {
  id: 'd1',
  status: 'READY',
  guide: 'Giọng cổ.',
  items: [{ name: 'Thông báo trò chơi', content: 'Thông báo ngắn và rõ.' }],
  samples: [
    { segmentId: 's1', source: '他走了。', current: 'Anh đi rồi.', translation: 'Hắn đi.' },
  ],
  translatedChapters: 32,
};

function setup(options: { write?: boolean; states?: SuggestionState[]; failApply?: boolean } = {}) {
  const states = [...(options.states ?? [{ translatedChapters: 32 }])];
  const api = {
    suggestion: vi.fn(() => of(states.length > 1 ? states.shift()! : states[0]!)),
    voice: vi.fn(() => of({ guide: 'Giọng đang dùng.' })),
    suggest: vi.fn(() => of(undefined)),
    apply: vi.fn(() => (options.failApply ? throwError(() => new Error('x')) : of(undefined))),
  };
  TestBed.resetTestingModule();
  TestBed.configureTestingModule({
    imports: [NovelTranslateModule],
    providers: [
      { provide: StyleGuideApiService, useValue: api },
      { provide: PermissionService, useValue: { has: () => options.write !== false } },
    ],
  });
  const fixture = TestBed.createComponent(StyleSuggestionComponent);
  fixture.componentRef.setInput('novelId', 'n1');
  const applied = vi.fn();
  fixture.componentInstance.applied.subscribe(applied);
  const view = dom(fixture);
  view.settle();
  const values = () =>
    Array.from(document.body.querySelectorAll<HTMLInputElement>('input, textarea')).map(
      (f) => f.value,
    );
  return { api, fixture, applied, values, ...view };
}

describe('StyleSuggestionComponent', () => {
  afterEach(() => {
    vi.useRealTimers();
    document.body.innerHTML = '';
  });

  it('asks for a suggestion with the number of translated chapters shown', () => {
    const { text, click, api } = setup();
    expect(text()).toContain('32');
    expect(text()).toContain('Giọng đang dùng.');
    click('AI gợi ý văn phong');
    expect(api.suggest).toHaveBeenCalledWith('n1', '');
  });

  it('has no button without NOVEL_TRANSLATE_CONFIG_WRITE', () => {
    const { buttons, text } = setup({ write: false, states: [ready] });
    expect(buttons('AI gợi ý văn phong')).toHaveLength(0);
    expect(buttons('Áp dụng')).toHaveLength(0);
    expect(text()).toContain('Giọng đang dùng.');
  });

  it('polls while running and stops when the draft is ready', async () => {
    vi.useFakeTimers();
    const { api, text, settle, values } = setup({
      states: [{ status: 'RUNNING', translatedChapters: 32 }, ready],
    });
    expect(text()).toContain('AI đang đọc');
    await vi.advanceTimersByTimeAsync(5000);
    settle();
    // ngModel ghi giá trị vào ô ở microtask sau.
    await vi.advanceTimersByTimeAsync(0);
    expect(text()).toContain('Anh đi rồi.');
    expect(values()).toContain('Hắn đi.');
    vi.advanceTimersByTime(20000);
    expect(api.suggestion).toHaveBeenCalledTimes(2);
  });

  it('stops polling once destroyed', () => {
    vi.useFakeTimers();
    const { api, fixture } = setup({ states: [{ status: 'RUNNING', translatedChapters: 1 }] });
    fixture.destroy();
    vi.advanceTimersByTime(20000);
    expect(api.suggestion).toHaveBeenCalledTimes(1);
  });

  it('applies what the person edited and keeps the text after reloading', () => {
    const { type, click, api, applied, values } = setup({ states: [ready] });
    expect(values()).toContain('Thông báo trò chơi');
    type('Hướng dẫn giọng văn', 'Giọng hiện đại.');
    type('Nội dung', 'Thông báo dễ hiểu.');
    type('Đề xuất', 'Hắn bỏ đi.');
    click('Áp dụng');
    expect(api.apply).toHaveBeenCalledWith('n1', {
      guide: 'Giọng hiện đại.',
      items: [{ name: 'Thông báo trò chơi', content: 'Thông báo dễ hiểu.' }],
      samples: [{ source: '他走了。', translation: 'Hắn bỏ đi.' }],
    });
    expect(applied).toHaveBeenCalled();
    expect(values()).toContain('Hắn bỏ đi.');
  });

  it('sends the feedback with a new run', () => {
    const { type, click, api } = setup({ states: [ready] });
    type('Góp ý cho lần gợi ý sau', 'cổ hơn');
    click('Gợi ý lại');
    expect(api.suggest).toHaveBeenCalledWith('n1', 'cổ hơn');
  });

  it('shows a failed run and lets it be started again', () => {
    const { text, buttons } = setup({
      states: [{ status: 'FAILED', error: 'agent task failed', translatedChapters: 3 }],
    });
    expect(text()).toContain('agent task failed');
    expect(buttons('AI gợi ý văn phong')[0]!.disabled).toBe(false);
  });

  it('keeps the typed text when applying fails', () => {
    const { type, click, values, applied } = setup({ states: [ready], failApply: true });
    type('Hướng dẫn giọng văn', 'Giữ tôi.');
    click('Áp dụng');
    expect(values()).toContain('Giữ tôi.');
    expect(applied).not.toHaveBeenCalled();
  });

  it('keeps polling after one failed request', async () => {
    vi.useFakeTimers();
    const running: SuggestionState = { status: 'RUNNING', translatedChapters: 1 };
    const { api, text, settle } = setup({ states: [running, ready] });
    api.suggestion.mockImplementationOnce(() => throwError(() => new Error('502')));
    await vi.advanceTimersByTimeAsync(5000);
    await vi.advanceTimersByTimeAsync(5000);
    settle();
    expect(text()).toContain('Anh đi rồi.');
  });

  it('does not apply a guide over 4000 characters', () => {
    const { type, buttons, text } = setup({ states: [ready] });
    type('Hướng dẫn giọng văn', 'x'.repeat(4001));
    expect(buttons('Áp dụng')[0]!.disabled).toBe(true);
    expect(text()).toContain('4000');
  });
});
