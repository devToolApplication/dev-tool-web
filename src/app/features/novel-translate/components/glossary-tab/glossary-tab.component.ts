import { ChangeDetectionStrategy, Component, OnInit, computed, inject, input, signal } from '@angular/core';
import { Observable } from 'rxjs';
import { PermissionService } from '@core/auth/permission.service';
import { extractErrorMessage } from '@core/http/error-message';
import { I18nService } from '@core/i18n/i18n.service';
import type { TableConfig, TablePage } from '@shared/ui/patterns/table/table-config.model';
import { GlossaryApiService } from '../../api/glossary-api.service';
import type { GlossaryEntryRow } from '../../models/glossary-entry.model';
import { GlossaryStore } from '../../stores/glossary.store';

export const TERMS_PER_PAGE = 20;

interface TermForm {
  /** null: đang thêm mới. */
  readonly id: string | null;
  readonly original: string;
  readonly translated: string;
  readonly aliases: string;
}

/** Thuật ngữ của một truyện: tìm, thêm, sửa, duyệt, xoá. */
@Component({
  selector: 'nt-glossary-tab',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [GlossaryStore],
  templateUrl: './glossary-tab.component.html',
})
export class GlossaryTabComponent implements OnInit {
  private readonly api = inject(GlossaryApiService);
  private readonly permissions = inject(PermissionService);
  private readonly i18n = inject(I18nService);
  protected readonly store = inject(GlossaryStore);

  readonly novelId = input.required<string>();

  protected readonly canWrite = computed(() => this.permissions.has('NOVEL_TRANSLATE_CONFIG_WRITE'));
  protected readonly query = signal('');
  private readonly pageIndex = signal(0);
  protected readonly form = signal<TermForm | null>(null);
  protected readonly removing = signal<GlossaryEntryRow | null>(null);
  protected readonly saving = signal(false);
  protected readonly error = signal<string | null>(null);

  private readonly matching = computed(() => {
    const q = this.query().trim().toLowerCase();
    return this.store.rows().filter((r) => [r.original, r.translated, ...r.aliases].some((s) => s.toLowerCase().includes(q)));
  });
  protected readonly page = computed<TablePage>(() => {
    const total = this.matching().length;
    const last = Math.max(0, Math.ceil(total / TERMS_PER_PAGE) - 1);
    return { page: Math.min(this.pageIndex(), last), size: TERMS_PER_PAGE, totalElements: total };
  });
  protected readonly rows = computed(() => {
    const start = this.page().page * TERMS_PER_PAGE;
    return this.matching().slice(start, start + TERMS_PER_PAGE);
  });

  protected readonly config: TableConfig<GlossaryEntryRow> = {
    rowKey: (row) => row.id,
    mobileLayout: 'cards',
    columns: [
      { key: 'original', header: 'novelTranslate.glossary.col.original', type: 'text', value: (r) => r.original, mobilePriority: 1 },
      { key: 'translated', header: 'novelTranslate.glossary.col.translated', type: 'text', value: (r) => r.translated, mobilePriority: 2 },
      { key: 'aliases', header: 'novelTranslate.context.terms.aliases', type: 'text', value: (r) => r.aliases.join(', '), mobilePriority: 3 },
      { key: 'type', header: 'novelTranslate.context.terms.type', type: 'text', value: (r) => this.i18n.t('novelTranslate.context.terms.types.' + r.type), mobilePriority: 3 },
      { key: 'status', header: 'novelTranslate.glossary.col.status', type: 'custom', customTemplateKey: 'status', mobilePriority: 3 },
      { key: 'actions', header: 'novelTranslate.glossary.col.actions', type: 'custom', customTemplateKey: 'actions', mobilePriority: 3 },
    ],
  };

  ngOnInit(): void {
    this.reload();
  }

  protected reload(): void {
    this.store.load(this.novelId());
  }

  protected search(value: string | null): void {
    this.query.set(value ?? '');
    this.pageIndex.set(0);
  }

  protected onPage(page: TablePage): void {
    this.pageIndex.set(page.page);
  }

  protected add(): void {
    this.open({ id: null, original: '', translated: '', aliases: '' });
  }

  protected edit(row: GlossaryEntryRow): void {
    this.open({ id: row.id, original: row.original, translated: row.translated, aliases: row.aliases.join(', ') });
  }

  protected patch(field: 'original' | 'translated' | 'aliases', value: string | null): void {
    this.form.update((form) => form && { ...form, [field]: value ?? '' });
  }

  protected complete(form: TermForm): boolean {
    return !!form.original.trim() && !!form.translated.trim();
  }

  protected save(): void {
    const form = this.form();
    if (!form || !this.complete(form) || this.saving()) return;
    const changes = {
      translated: form.translated.trim(),
      aliases: form.aliases.split(/[,，]/).map((a) => a.trim()).filter(Boolean),
    };
    this.run(
      form.id
        ? this.api.update(this.novelId(), form.id, changes)
        : this.api.create(this.novelId(), { original: form.original.trim(), ...changes }),
      () => this.form.set(null),
    );
  }

  protected approve(row: GlossaryEntryRow): void {
    this.store.approve(this.novelId(), row.id);
  }

  protected askRemove(row: GlossaryEntryRow): void {
    this.error.set(null);
    this.removing.set(row);
  }

  protected remove(): void {
    const row = this.removing();
    if (!row || this.saving()) return;
    this.run(this.api.remove(this.novelId(), row.id), () => this.removing.set(null));
  }

  private open(form: TermForm): void {
    this.error.set(null);
    this.form.set(form);
  }

  /** Lỗi thì giữ nguyên hộp thoại và chữ đang gõ. */
  private run(request: Observable<unknown>, close: () => void): void {
    this.saving.set(true);
    this.error.set(null);
    request.subscribe({
      next: () => {
        this.saving.set(false);
        close();
        this.reload();
      },
      error: (e: unknown) => {
        this.saving.set(false);
        this.error.set(extractErrorMessage(e) ?? this.i18n.t('novelTranslate.context.saveFailed'));
      },
    });
  }
}
