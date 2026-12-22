import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { STYLE_FIELDS, StyleField, StyleGuide, StyleGuideApiService } from '../../api/style-guide-api.service';
import { ContextTab } from '../context-tab';

/** Quy ước văn phong của một truyện. */
@Component({
  selector: 'nt-style-tab',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './style-tab.component.html',
})
export class StyleTabComponent extends ContextTab<StyleGuide> {
  private readonly api = inject(StyleGuideApiService);

  protected readonly fields = STYLE_FIELDS;
  protected readonly loadFailed = 'novelTranslate.context.style.loadFailed';
  protected readonly guide = signal<StyleGuide>({});
  protected readonly drafts = signal<Partial<Record<StyleField, string>>>({});

  protected fetch() {
    return this.api.get(this.novelId());
  }

  protected show(guide: StyleGuide): void {
    this.guide.set(guide);
  }

  protected value(field: StyleField): string {
    return this.drafts()[field] ?? this.guide()[field]?.value ?? '';
  }

  protected type(field: StyleField, value: string | null): void {
    this.drafts.update((drafts) => ({ ...drafts, [field]: value ?? '' }));
  }

  protected changed(field: StyleField): boolean {
    return this.value(field).trim() !== (this.guide()[field]?.value ?? '');
  }

  protected save(field: StyleField): void {
    this.run(this.api.set(this.novelId(), field, this.value(field).trim()), () =>
      this.drafts.update(({ [field]: _saved, ...rest }) => rest),
    );
  }
}
