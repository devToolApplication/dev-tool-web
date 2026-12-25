import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { StyleGuideApiService } from '../../api/style-guide-api.service';
import {
  MAX_STYLE_CONTENT,
  MAX_STYLE_NAME,
  styleChangeHistory,
  type StyleChange,
  type StyleChangeDraft,
  type StyleItem,
  type StyleItemDraft,
} from '../../models/style.model';
import { ContextTab } from '../context-tab';

interface StyleRow {
  readonly item: StyleItem;
  readonly current?: StyleChange;
  readonly history: readonly StyleChange[];
  readonly name: string;
  readonly content: string;
  readonly changed: boolean;
}

/** Danh sách quy ước văn phong theo truyện. */
@Component({
  selector: 'nt-style-tab',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './style-tab.component.html',
  styleUrl: '../style-form.css',
})
export class StyleTabComponent extends ContextTab<StyleItem[]> {
  private readonly api = inject(StyleGuideApiService);

  protected readonly loadFailed = 'novelTranslate.context.style.loadFailed';
  protected readonly items = signal<StyleItem[]>([]);
  protected readonly drafts = signal<Record<string, StyleItemDraft>>({});
  protected readonly editingId = signal<string | null>(null);
  /** Mục (hoặc một lần đổi của mục) đang chờ xác nhận xoá. */
  protected readonly removing = signal<{
    readonly item: StyleItem;
    readonly change?: StyleChange;
  } | null>(null);
  protected readonly expandedHistory = signal<Record<string, boolean>>({});
  protected readonly newItem = signal<StyleItemDraft | null>(null);
  protected readonly changeDraft = signal<{
    readonly item: StyleItem;
    readonly value: StyleChangeDraft;
  } | null>(null);
  protected readonly rows = computed<StyleRow[]>(() =>
    this.items().map((item) => {
      const changes = styleChangeHistory(item.changes);
      const current = changes[0];
      const draft = this.drafts()[item.id];
      const name = draft?.name ?? item.name;
      const content = draft?.content ?? current?.content ?? '';
      return {
        item,
        current,
        history: changes.slice(1),
        name,
        content,
        changed: name.trim() !== item.name || content.trim() !== (current?.content ?? ''),
      };
    }),
  );

  protected fetch() {
    return this.api.get(this.novelId());
  }

  protected show(items: StyleItem[]): void {
    this.items.set(items);
    this.drafts.set({});
  }

  protected startAdd(): void {
    this.newItem.set({ name: '', content: '' });
  }

  protected setNewName(name: string | null): void {
    this.newItem.update((item) => item && { ...item, name: name ?? '' });
  }

  protected setNewContent(content: string | null): void {
    this.newItem.update((item) => item && { ...item, content: content ?? '' });
  }

  protected saveNew(): void {
    const item = this.newItem();
    if (!item || !this.valid(item)) return;
    this.run(
      this.api.add(this.novelId(), { name: item.name.trim(), content: item.content.trim() }),
      () => this.newItem.set(null),
    );
  }

  protected startEdit(id: string): void {
    this.drafts.set({});
    this.editingId.set(id);
  }

  protected cancelEdit(): void {
    this.drafts.set({});
    this.editingId.set(null);
  }

  protected setName(item: StyleItem, name: string | null): void {
    this.setDraft(item, { name: name ?? '' });
  }

  protected setContent(item: StyleItem, content: string | null): void {
    this.setDraft(item, { content: content ?? '' });
  }

  protected save(row: StyleRow): void {
    if (!this.valid({ name: row.name, content: row.content }) || !row.changed) return;
    this.run(
      this.api.edit(this.novelId(), row.item.id, {
        name: row.name.trim(),
        content: row.content.trim(),
      }),
      () => this.cancelEdit(),
    );
  }

  protected askRemove(item: StyleItem, change?: StyleChange): void {
    this.error.set(null);
    this.removing.set({ item, change });
  }

  protected remove(): void {
    const target = this.removing();
    if (!target) return;
    const { item, change } = target;
    this.run(
      change
        ? this.api.removeChange(this.novelId(), item.id, change.id)
        : this.api.remove(this.novelId(), item.id),
      () => this.removing.set(null),
    );
  }

  protected startChange(row: StyleRow): void {
    this.changeDraft.set({
      item: row.item,
      value: { fromChapter: (row.current?.fromChapter ?? 0) + 1, content: '' },
    });
  }

  protected setChangeChapter(fromChapter: number | null): void {
    this.changeDraft.update(
      (draft) => draft && { ...draft, value: { ...draft.value, fromChapter: fromChapter ?? 0 } },
    );
  }

  protected setChangeContent(content: string | null): void {
    this.changeDraft.update(
      (draft) => draft && { ...draft, value: { ...draft.value, content: content ?? '' } },
    );
  }

  protected saveChange(): void {
    const draft = this.changeDraft();
    if (!draft || !this.validChange(draft.value)) return;
    this.run(
      this.api.addChange(this.novelId(), draft.item.id, {
        fromChapter: draft.value.fromChapter,
        content: draft.value.content.trim(),
      }),
      () => this.changeDraft.set(null),
    );
  }

  protected cancelChange(): void {
    this.changeDraft.set(null);
  }

  protected setHistoryOpen(id: string, event: Event): void {
    const details = event.currentTarget;
    if (details instanceof HTMLDetailsElement) {
      this.expandedHistory.update((expanded) => ({ ...expanded, [id]: details.open }));
    }
  }

  protected valid(item: StyleItemDraft): boolean {
    return (
      !!item.name.trim() &&
      item.name.length <= MAX_STYLE_NAME &&
      item.content.length <= MAX_STYLE_CONTENT
    );
  }

  protected validChange(change: StyleChangeDraft): boolean {
    return (
      Number.isInteger(change.fromChapter) &&
      change.fromChapter >= 1 &&
      change.content.length <= MAX_STYLE_CONTENT
    );
  }

  private setDraft(item: StyleItem, patch: Partial<StyleItemDraft>): void {
    const current = styleChangeHistory(item.changes)[0];
    this.drafts.update((drafts) => ({
      ...drafts,
      [item.id]: {
        name: drafts[item.id]?.name ?? item.name,
        content: drafts[item.id]?.content ?? current?.content ?? '',
        ...patch,
      },
    }));
  }
}
