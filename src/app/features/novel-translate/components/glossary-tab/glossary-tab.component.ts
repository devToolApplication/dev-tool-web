import { ChangeDetectionStrategy, Component, OnInit, computed, inject, input, signal } from '@angular/core';
import { Observable, concat, reduce } from 'rxjs';
import { PermissionService } from '@core/auth/permission.service';
import { extractErrorMessage } from '@core/http/error-message';
import { I18nService } from '@core/i18n/i18n.service';
import type { TableConfig, TablePage } from '@shared/ui/patterns/table/table-config.model';
import { BulkAction, GlossaryApiService } from '../../api/glossary-api.service';
import type { GlossaryEntryRow } from '../../models/glossary-entry.model';
import { GlossaryStore } from '../../stores/glossary.store';

export const TERMS_PER_PAGE = 20;
/** Số mục một lần gọi service nhận. */
const BULK_LIMIT = 500;

type StatusFilter = '' | 'PROPOSED' | 'APPROVED';
const isProposed = (row: GlossaryEntryRow) => row.status === 'PROPOSED';
const isApproved = (row: GlossaryEntryRow) => row.status === 'APPROVED' || row.status === 'LOCKED';

interface TermForm {
  /** null: đang thêm mới. */
  readonly id: string | null;
  readonly original: string;
  readonly translated: string;
  readonly aliases: string;
  readonly reason: string;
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

  protected readonly status = signal<StatusFilter>('');
  protected readonly statusOptions = computed(() => {
    const rows = this.store.rows();
    const option = (value: StatusFilter, label: string, count: number) => ({ value, label, count });
    return [
      option('', 'novelTranslate.glossary.filterAll', rows.length),
      option('PROPOSED', 'novelTranslate.glossary.filterProposed', rows.filter(isProposed).length),
      option('APPROVED', 'novelTranslate.glossary.filterApproved', rows.filter(isApproved).length),
    ];
  });

  private readonly matching = computed(() => {
    const q = this.query().trim().toLowerCase();
    const status = this.status();
    return this.store
      .rows()
      .filter((r) => !status || (status === 'PROPOSED' ? isProposed(r) : isApproved(r)))
      .filter((r) => [r.original, r.translated, ...r.aliases].some((s) => s.toLowerCase().includes(q)));
  });

  private readonly picked = signal<readonly string[]>([]);
  /** Chỉ những mục đang chọn và đang khớp lọc: số trên nút đúng bằng số sẽ làm. */
  protected readonly selected = computed(() => {
    const picked = new Set(this.picked());
    return this.matching().filter((r) => picked.has(r.id));
  });
  protected readonly selectedKeys = computed(() => this.selected().map((r) => r.id));
  protected readonly approvable = computed(() => this.selected().filter(isProposed));
  protected readonly matchingCount = computed(() => this.matching().length);
  protected readonly selectionTitle = computed(
    () => `${this.i18n.t('novelTranslate.glossary.selected')} ${this.selected().length} ${this.i18n.t('novelTranslate.glossary.selectedUnit')}`,
  );
  protected readonly selectionDetail = computed(
    () =>
      `${this.approvable().length} ${this.i18n.t('novelTranslate.glossary.pendingUnit')}, ${this.selected().filter(isApproved).length} ${this.i18n.t('novelTranslate.glossary.approvedUnit')}`,
  );
  protected readonly confirmingBulk = signal(false);
  protected readonly working = signal(false);
  protected readonly notice = signal<string | null>(null);
  protected readonly bulkError = signal<string | null>(null);
  protected readonly historyOf = signal<GlossaryEntryRow | null>(null);
  protected readonly page = computed<TablePage>(() => {
    const total = this.matching().length;
    const last = Math.max(0, Math.ceil(total / TERMS_PER_PAGE) - 1);
    return { page: Math.min(this.pageIndex(), last), size: TERMS_PER_PAGE, totalElements: total };
  });
  protected readonly rows = computed(() => {
    const start = this.page().page * TERMS_PER_PAGE;
    return this.matching().slice(start, start + TERMS_PER_PAGE);
  });

  protected readonly config = computed<TableConfig<GlossaryEntryRow>>(() => ({
    rowKey: (row) => row.id,
    mobileLayout: 'cards',
    ...(this.canWrite() && { selection: { header: true } }),
    columns: this.columns,
    rowActions: [
      { id: 'history', icon: 'pi pi-history', label: 'novelTranslate.history.open' },
      ...(this.canWrite() ? [
        { id: 'edit', icon: 'pi pi-pencil', label: 'novelTranslate.context.edit' },
        { id: 'approve', icon: 'pi pi-check', label: 'novelTranslate.glossary.approve', visible: (row: GlossaryEntryRow) => row.status === 'PROPOSED' },
        { id: 'delete', icon: 'pi pi-trash', label: 'novelTranslate.context.delete', danger: true },
      ] : []),
    ],
  }));

  private readonly columns: TableConfig<GlossaryEntryRow>['columns'] = [
      { key: 'original', header: 'novelTranslate.glossary.col.original', type: 'text', value: (r) => r.original, mobilePriority: 1 },
      { key: 'translated', header: 'novelTranslate.glossary.col.translated', type: 'text', value: (r) => r.translated, mobilePriority: 2 },
      { key: 'aliases', header: 'novelTranslate.context.terms.aliases', type: 'text', value: (r) => r.aliases.join(', '), mobilePriority: 3 },
      { key: 'type', header: 'novelTranslate.context.terms.type', type: 'text', value: (r) => this.i18n.t('novelTranslate.context.terms.types.' + r.type), mobilePriority: 3 },
      { key: 'status', header: 'novelTranslate.glossary.col.status', type: 'custom', customTemplateKey: 'status', mobilePriority: 3 },
  ];

  protected onRowAction(id: string, row: GlossaryEntryRow): void {
    if (id === 'history') this.historyOf.set(row);
    if (id === 'edit' && this.canWrite()) this.edit(row);
    if (id === 'approve' && this.canWrite() && row.status === 'PROPOSED') this.approve(row);
    if (id === 'delete' && this.canWrite()) this.askRemove(row);
  }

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

  protected filterBy(status: StatusFilter): void {
    this.status.set(status);
    this.pageIndex.set(0);
  }

  protected select(keys: string[]): void {
    this.notice.set(null);
    this.picked.set(keys);
  }

  protected selectMatching(): void {
    this.select(this.matching().map((r) => r.id));
  }

  protected bulkApprove(): void {
    this.bulk(this.approvable(), 'APPROVE');
  }

  protected bulkRemove(): void {
    this.bulk(this.selected(), 'DELETE');
  }

  private bulk(rows: readonly GlossaryEntryRow[], action: BulkAction): void {
    if (!rows.length || this.working()) return;
    const ids = rows.map((r) => r.id);
    const calls = Array.from({ length: Math.ceil(ids.length / BULK_LIMIT) }, (_, i) =>
      this.api.bulk(this.novelId(), ids.slice(i * BULK_LIMIT, (i + 1) * BULK_LIMIT), action),
    );
    this.working.set(true);
    this.notice.set(null);
    this.bulkError.set(null);
    concat(...calls)
      .pipe(reduce((sum, r) => ({ done: sum.done + r.done, skipped: sum.skipped + r.skipped }), { done: 0, skipped: 0 }))
      .subscribe({
        next: ({ done, skipped }) => {
          this.working.set(false);
          this.confirmingBulk.set(false);
          this.picked.set([]);
          this.notice.set(
            `${this.i18n.t('novelTranslate.glossary.bulkDone')} ${done}, ${this.i18n.t('novelTranslate.glossary.bulkSkipped')} ${skipped}.`,
          );
          this.reload();
        },
        error: (e: unknown) => {
          // Giữ lựa chọn để bấm lại; các đợt trước có thể đã xong nên tải lại.
          this.working.set(false);
          this.confirmingBulk.set(false);
          this.bulkError.set(extractErrorMessage(e) ?? this.i18n.t('novelTranslate.glossary.bulkFailed'));
          this.reload();
        },
      });
  }

  protected onPage(page: TablePage): void {
    this.pageIndex.set(page.page);
  }

  protected add(): void {
    this.open({ id: null, original: '', translated: '', aliases: '', reason: '' });
  }

  protected edit(row: GlossaryEntryRow): void {
    this.open({ id: row.id, original: row.original, translated: row.translated, aliases: row.aliases.join(', '), reason: '' });
  }

  protected patch(field: 'original' | 'translated' | 'aliases' | 'reason', value: string | null): void {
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
      ...(form.reason.trim() && { reason: form.reason.trim() }),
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
