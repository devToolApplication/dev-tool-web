import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { I18nService } from '@core/i18n/i18n.service';
import type { TableConfig } from '@shared/ui/patterns/table/table-config.model';
import { RELATION_TYPES, RelationApiService, RelationInput, RelationRow } from '../../api/relation-api.service';
import { ContextTab } from '../context-tab';

interface RelationForm extends RelationInput {
  /** null: đang thêm mới. */
  readonly id: string | null;
}

/** Hai nhân vật là gì của nhau, từ chương nào. */
@Component({
  selector: 'nt-relation-list',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './relation-list.component.html',
})
export class RelationListComponent extends ContextTab<RelationRow[]> {
  private readonly api = inject(RelationApiService);
  private readonly translator = inject(I18nService);

  protected readonly loadFailed = 'novelTranslate.context.relation.loadFailed';
  protected readonly types = RELATION_TYPES.map((type) => ({ label: type, value: type }));
  protected readonly rows = signal<readonly RelationRow[]>([]);
  protected readonly form = signal<RelationForm | null>(null);
  protected readonly removing = signal<RelationRow | null>(null);
  protected readonly tableConfig = computed<TableConfig<RelationRow>>(() => {
    this.translator.language();
    return {
      rowKey: (row) => row.id,
      mobileLayout: 'cards',
      columns: [
        {
          key: 'characters',
          header: 'novelTranslate.context.relation.characterA',
          type: 'text',
          value: (row) => `${row.characterAName} – ${row.characterBName}`,
          mobilePriority: 1,
        },
        {
          key: 'relation',
          header: 'novelTranslate.context.relation.type',
          type: 'text',
          value: (row) => `${row.type}${row.note ? ` · ${row.note}` : ''}`,
          mobilePriority: 2,
        },
        {
          key: 'fromChapter',
          header: 'novelTranslate.context.address.from',
          type: 'text',
          value: (row) => `${this.translator.t('novelTranslate.context.address.from')} ${row.fromChapter} · ${this.translator.t(`novelTranslate.context.by.${row.by}`)}`,
          mobilePriority: 3,
        },
      ],
      ...(this.canWrite() && {
        rowActions: [
          { id: 'edit', icon: 'pi pi-pencil', label: 'novelTranslate.context.edit' },
          { id: 'delete', icon: 'pi pi-trash', label: 'novelTranslate.context.delete', danger: true },
        ],
      }),
      emptyTitle: 'novelTranslate.context.relation.empty',
    };
  });

  protected fetch() {
    return this.api.list(this.novelId());
  }

  protected show(rows: RelationRow[]): void {
    this.rows.set(rows);
  }

  protected onRowAction(event: { id: string; row: RelationRow }): void {
    if (event.id === 'edit') this.edit(event.row);
    if (event.id === 'delete') this.askRemove(event.row);
  }

  protected add(): void {
    this.open({ id: null, characterA: '', characterB: '', type: 'khác', note: '', fromChapter: 1 });
  }

  protected edit({ id, characterA, characterB, type, note, fromChapter }: RelationRow): void {
    this.open({ id, characterA, characterB, type, note, fromChapter });
  }

  protected patch(field: keyof RelationInput, value: unknown): void {
    this.form.update((form) => form && { ...form, [field]: field === 'fromChapter' ? Number(value) : String(value ?? '') });
  }

  protected complete(form: RelationForm): boolean {
    return !!form.characterA.trim() && !!form.characterB.trim() && form.fromChapter >= 1;
  }

  protected save(): void {
    const form = this.form();
    if (!form || !this.complete(form)) return;
    const row: RelationInput = {
      characterA: form.characterA.trim(),
      characterB: form.characterB.trim(),
      type: form.type,
      note: form.note.trim(),
      fromChapter: form.fromChapter,
    };
    this.run(
      form.id ? this.api.update(this.novelId(), form.id, row) : this.api.create(this.novelId(), row),
      () => this.form.set(null),
    );
  }

  protected askRemove(row: RelationRow): void {
    this.error.set(null);
    this.removing.set(row);
  }

  protected remove(): void {
    const row = this.removing();
    if (row) this.run(this.api.remove(this.novelId(), row.id), () => this.removing.set(null));
  }

  private open(form: RelationForm): void {
    this.error.set(null);
    this.form.set(form);
  }
}
