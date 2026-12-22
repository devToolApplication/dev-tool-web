import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { NovelRule, RulesApiService } from '../../api/rules-api.service';
import { ContextTab } from '../context-tab';

/** Yêu cầu người dùng đặt cho cả truyện. */
@Component({
  selector: 'nt-rules-tab',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './rules-tab.component.html',
})
export class RulesTabComponent extends ContextTab<NovelRule[]> {
  private readonly api = inject(RulesApiService);

  protected readonly loadFailed = 'novelTranslate.context.rules.loadFailed';
  protected readonly rules = signal<readonly NovelRule[]>([]);
  protected readonly added = signal('');
  protected readonly editing = signal<NovelRule | null>(null);
  protected readonly removing = signal<NovelRule | null>(null);

  protected fetch() {
    return this.api.list(this.novelId());
  }

  protected show(rules: NovelRule[]): void {
    this.rules.set(rules);
  }

  protected create(): void {
    const text = this.added().trim();
    if (text) this.run(this.api.create(this.novelId(), text), () => this.added.set(''));
  }

  protected draft(text: string | null): void {
    this.editing.update((rule) => rule && { ...rule, text: text ?? '' });
  }

  protected save(): void {
    const rule = this.editing();
    const text = rule?.text.trim();
    if (rule && text) this.run(this.api.update(this.novelId(), rule.id, text), () => this.editing.set(null));
  }

  protected askRemove(rule: NovelRule): void {
    this.error.set(null);
    this.removing.set(rule);
  }

  protected remove(): void {
    const rule = this.removing();
    if (rule) this.run(this.api.remove(this.novelId(), rule.id), () => this.removing.set(null));
  }
}
