import { ChangeDetectionStrategy, Component, DestroyRef, inject, output, signal } from '@angular/core';
import { catchError, forkJoin, of, throwError } from 'rxjs';
import { STYLE_FIELDS, StyleField, StyleGuideApiService, StyleSuggestion } from '../../api/style-guide-api.service';
import { ContextTab } from '../context-tab';

const POLL_MS = 5000;
const GUIDE_MAX = 4000;

interface Data {
  readonly suggestion: StyleSuggestion;
  readonly voice: { readonly guide?: string };
}

interface Form {
  readonly id: string;
  readonly guide: string;
  readonly styleGuide: Partial<Record<StyleField, string>>;
  readonly samples: readonly { readonly source: string; readonly current?: string; readonly translation: string }[];
}

/** AI gợi ý văn phong từ các chương đã dịch; người sửa rồi mới áp dụng. */
@Component({
  selector: 'nt-style-suggestion',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './style-suggestion.component.html',
  styles: '.guide { white-space: pre-line; }',
})
export class StyleSuggestionComponent extends ContextTab<Data> {
  private readonly api = inject(StyleGuideApiService);
  private timer?: ReturnType<typeof setTimeout>;

  readonly applied = output<void>();
  private destroyed = false;
  protected readonly guideMax = GUIDE_MAX;

  protected readonly fields = STYLE_FIELDS;
  protected readonly loadFailed = 'novelTranslate.context.suggestion.loadFailed';
  protected readonly data = signal<Data | null>(null);
  protected readonly form = signal<Form | null>(null);
  protected readonly feedback = signal('');

  constructor() {
    super();
    inject(DestroyRef).onDestroy(() => {
      this.destroyed = true;
      clearTimeout(this.timer);
    });
  }

  protected fetch() {
    return forkJoin({ suggestion: this.api.suggestion(this.novelId()), voice: this.api.voice(this.novelId()) }).pipe(
      // Hỏi lại mà lỗi thì giữ màn hình đang có, lần sau hỏi tiếp.
      catchError((e: unknown) => {
        const shown = this.data();
        return shown ? of(shown) : throwError(() => e);
      }),
    );
  }

  /** Ô vừa lưu trên tab thì bản nháp theo, để Áp dụng không ghi ngược giá trị cũ. */
  adopt(field: StyleField, value: string): void {
    this.setField(field, value);
  }

  protected show(data: Data): void {
    if (this.destroyed) return;
    this.data.set(data);
    const draft = data.suggestion;
    clearTimeout(this.timer);
    if (draft.status === 'RUNNING') this.timer = setTimeout(() => this.load(), POLL_MS);
    if (draft.status !== 'READY' || !draft.id) {
      this.form.set(null);
    } else if (this.form()?.id !== draft.id) {
      // Cùng một bản nháp thì giữ chữ đang sửa.
      this.form.set({ id: draft.id, guide: draft.guide ?? '', styleGuide: draft.styleGuide ?? {}, samples: draft.samples ?? [] });
    }
  }

  protected setGuide(value: string | null): void {
    this.form.update((form) => form && { ...form, guide: value ?? '' });
  }

  protected setField(field: StyleField, value: string | null): void {
    this.form.update((form) => form && { ...form, styleGuide: { ...form.styleGuide, [field]: value ?? '' } });
  }

  protected setSample(index: number, value: string | null): void {
    this.form.update(
      (form) => form && { ...form, samples: form.samples.map((s, i) => (i === index ? { ...s, translation: value ?? '' } : s)) },
    );
  }

  protected suggest(): void {
    this.run(this.api.suggest(this.novelId(), this.feedback().trim()));
  }

  protected apply(): void {
    const form = this.form();
    if (!form) return;
    const input = {
      guide: form.guide.trim(),
      styleGuide: form.styleGuide,
      samples: form.samples.map(({ source, translation }) => ({ source, translation })),
    };
    this.run(this.api.apply(this.novelId(), input), () => this.applied.emit());
  }
}
