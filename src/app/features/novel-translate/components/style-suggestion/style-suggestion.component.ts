import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  inject,
  output,
  signal,
} from '@angular/core';
import { catchError, forkJoin, of, throwError } from 'rxjs';
import { StyleGuideApiService, type StyleSuggestion } from '../../api/style-guide-api.service';
import { validStyleItems, type StyleItemDraft } from '../../models/style.model';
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
  readonly items: readonly StyleItemDraft[];
  readonly samples: readonly {
    readonly source: string;
    readonly current?: string;
    readonly translation: string;
  }[];
}

/** AI gợi ý văn phong từ các chương đã dịch; người sửa rồi mới áp dụng. */
@Component({
  selector: 'nt-style-suggestion',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './style-suggestion.component.html',
  styleUrl: '../style-form.css',
  styles: '.guide { white-space: pre-line; }',
})
export class StyleSuggestionComponent extends ContextTab<Data> {
  private readonly api = inject(StyleGuideApiService);
  private timer?: ReturnType<typeof setTimeout>;

  readonly applied = output<void>();
  private destroyed = false;
  protected readonly guideMax = GUIDE_MAX;

  protected readonly loadFailed = 'novelTranslate.context.suggestion.loadFailed';
  protected readonly data = signal<Data | null>(null);
  protected readonly form = signal<Form | null>(null);
  protected readonly feedback = signal('');
  protected readonly itemsValid = computed(() => validStyleItems(this.form()?.items ?? []));

  constructor() {
    super();
    inject(DestroyRef).onDestroy(() => {
      this.destroyed = true;
      clearTimeout(this.timer);
    });
  }

  protected fetch() {
    return forkJoin({
      suggestion: this.api.suggestion(this.novelId()),
      voice: this.api.voice(this.novelId()),
    }).pipe(
      catchError((e: unknown) => {
        const shown = this.data();
        return shown ? of(shown) : throwError(() => e);
      }),
    );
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
      this.form.set({
        id: draft.id,
        guide: draft.guide ?? '',
        items: draft.items ?? [],
        samples: draft.samples ?? [],
      });
    }
  }

  protected setGuide(value: string | null): void {
    this.form.update((form) => form && { ...form, guide: value ?? '' });
  }

  protected setItemName(index: number, name: string | null): void {
    this.setItem(index, { name: name ?? '' });
  }

  protected setItemContent(index: number, content: string | null): void {
    this.setItem(index, { content: content ?? '' });
  }

  protected addItem(): void {
    this.form.update((form) => {
      if (!form || form.items.length >= 15) return form;
      return { ...form, items: [...form.items, { name: '', content: '' }] };
    });
  }

  protected removeItem(index: number): void {
    this.form.update(
      (form) =>
        form && { ...form, items: form.items.filter((_, itemIndex) => itemIndex !== index) },
    );
  }

  protected setSample(index: number, value: string | null): void {
    this.form.update(
      (form) =>
        form && {
          ...form,
          samples: form.samples.map((sample, itemIndex) =>
            itemIndex === index ? { ...sample, translation: value ?? '' } : sample,
          ),
        },
    );
  }

  protected suggest(): void {
    this.run(this.api.suggest(this.novelId(), this.feedback().trim()));
  }

  protected apply(): void {
    const form = this.form();
    if (!form || !this.itemsValid() || form.guide.length > GUIDE_MAX) return;
    const input = {
      guide: form.guide.trim(),
      items: form.items.map(({ name, content }) => ({
        name: name.trim(),
        content: content.trim(),
      })),
      samples: form.samples.map(({ source, translation }) => ({ source, translation })),
    };
    this.run(this.api.apply(this.novelId(), input), () => this.applied.emit());
  }

  private setItem(index: number, patch: Partial<StyleItemDraft>): void {
    this.form.update(
      (form) =>
        form && {
          ...form,
          items: form.items.map((item, itemIndex) =>
            itemIndex === index ? { ...item, ...patch } : item,
          ),
        },
    );
  }
}
