import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { PermissionService } from '@core/auth/permission.service';
import { extractErrorMessage } from '@core/http/error-message';
import { I18nService } from '@core/i18n/i18n.service';
import type { TableConfig } from '@shared/ui/patterns/table/table-config.model';
import type { ChipVariant } from '@shared/ui/data-display/chip/chip.component';
import { GenreApiService } from '../../api/genre-api.service';
import { Decision, ProposalApiService } from '../../api/proposal-api.service';
import { chapterRange } from '../../models/batch.model';
import {
  PROPOSAL_TYPES,
  describeProposal,
  type ProposalRow,
  type ProposalType,
  type ProposalValue,
} from '../../models/proposal.model';
import { ProposalStore } from '../../stores/proposal.store';

/** Số đề xuất một lần gọi service nhận. */
const DECIDE_LIMIT = 500;

interface Shown extends ProposalRow {
  readonly title: string;
  readonly beforeText: string;
  readonly afterText: string;
}

/** Đề xuất sửa ngữ cảnh: xem "đang có → đề xuất", tick rồi áp dụng hoặc bỏ. */
@Component({
  selector: 'nt-proposals-tab',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './proposals-tab.component.html',
  styleUrl: './proposals-tab.component.css',
})
export class ProposalsTabComponent {
  private readonly api = inject(ProposalApiService);
  private readonly permissions = inject(PermissionService);
  private readonly i18n = inject(I18nService);
  protected readonly store = inject(ProposalStore);

  readonly novelId = input.required<string>();

  private readonly genreNames = signal<ReadonlyMap<string, string>>(new Map());
  protected readonly canWrite = computed(() => this.permissions.has('NOVEL_TRANSLATE_CONFIG_WRITE'));
  protected readonly view = signal<'PENDING' | 'HANDLED'>('PENDING');
  protected readonly type = signal<ProposalType | ''>('');

  constructor() {
    inject(GenreApiService)
      .list()
      .subscribe({
        next: (all) => this.genreNames.set(new Map(all.map((g) => [g.id, g.name]))),
        error: () => undefined,
      });
  }

  private readonly all = computed<readonly ProposalRow[]>(() =>
    this.view() === 'PENDING' ? this.store.pending() : this.store.handled(),
  );
  protected readonly typeOptions = computed(() => {
    const all = this.all();
    const option = (value: ProposalType | '', label: string, count: number) => ({ value, label, count });
    return [
      option('', 'novelTranslate.common.all', all.length),
      ...PROPOSAL_TYPES.filter((type) => type !== 'FACT' && type !== 'GENRE').map((type) =>
        option(type, `novelTranslate.proposals.type.${type}`, all.filter((row) => row.type === type).length),
      ),
    ];
  });
  protected readonly viewOptions = [
    { value: 'PENDING', label: 'novelTranslate.proposals.pending' },
    { value: 'HANDLED', label: 'novelTranslate.proposals.handled' },
  ];

  protected readonly rows = computed<Shown[]>(() => {
    const names = {
      genre: (id: string) => this.genreNames().get(id) ?? id,
      event: this.i18n.t('novelTranslate.proposals.event'),
    };
    const type = this.type();
    return this.all()
      .filter((r) => !type || r.type === type)
      .map((r) => {
        const d = describeProposal(r, names);
        return { ...r, title: d.title, beforeText: d.before, afterText: d.after };
      });
  });

  private readonly picked = signal<readonly string[]>([]);
  /** Chỉ những mục đang chọn và đang hiện: số trên nút đúng bằng số sẽ làm. */
  protected readonly selected = computed(() => {
    if (this.view() !== 'PENDING') return [];
    const picked = new Set(this.picked());
    return this.rows().filter((r) => picked.has(r.id));
  });
  protected readonly canEditSelected = computed(() => {
    const selected = this.selected();
    return selected.length === 1 && selected[0] !== undefined && this.canEdit(selected[0]);
  });
  protected readonly selectedKeys = computed(() => this.selected().map((r) => r.id));
  protected readonly selectionTitle = computed(
    () =>
      `${this.i18n.t('novelTranslate.proposals.selected')} ${this.selected().length} ${this.i18n.t('novelTranslate.proposals.unit')}`,
  );
  protected readonly working = signal<Decision | null>(null);
  protected readonly notice = signal<string | null>(null);
  protected readonly failure = signal<string | null>(null);
  protected readonly editing = signal<ProposalRow | null>(null);
  protected readonly editedValue = signal('');

  protected readonly config = computed<TableConfig<Shown>>(() => ({
    rowKey: (row) => row.id,
    mobileLayout: 'cards',
    ...(this.canWrite() && this.view() === 'PENDING' && { selection: { header: true } }),
    columns: [
      { key: 'type', header: 'novelTranslate.proposals.col.type', type: 'text', value: (r) => this.i18n.t(`novelTranslate.proposals.type.${r.type}`), mobilePriority: 2 },
      { key: 'change', header: 'novelTranslate.proposals.col.change', type: 'custom', customTemplateKey: 'change', mobilePriority: 1 },
      { key: 'reason', header: 'novelTranslate.proposals.col.reason', type: 'text', value: (r) => r.reason, mobilePriority: 3 },
      {
        key: 'chapters',
        header: 'novelTranslate.proposals.col.chapters',
        type: 'text',
        value: (r) => (r.chapters.length ? `${this.i18n.t('novelTranslate.batch.chapter')} ${chapterRange(r.chapters)}` : '—'),
        mobilePriority: 3,
      },
    ],
  }));

  protected badge(row: ProposalRow): { text: string; variant: ChipVariant } {
    const t = (key: string) => this.i18n.t(`novelTranslate.proposals.badge.${key}`);
    if (row.status !== 'PENDING') {
      return { text: t(row.status), variant: row.status === 'APPLIED' ? 'success' : 'muted' };
    }
    if (row.action === 'DELETE') return { text: t('DELETE'), variant: 'danger' };
    if (row.action === 'UPDATE') return { text: t('UPDATE'), variant: 'warning' };
    if (row.fromChapter) return { text: `${t('FROM')} ${row.fromChapter}`, variant: 'link' };
    return { text: t('ADD'), variant: 'success' };
  }

  protected show(view: 'PENDING' | 'HANDLED'): void {
    this.view.set(view);
    this.picked.set([]);
    this.notice.set(null);
    this.failure.set(null);
    if (view === 'HANDLED') this.store.loadHandled();
  }

  protected select(keys: string[]): void {
    this.notice.set(null);
    this.picked.set(keys);
    this.editing.set(null);
  }

  protected canEdit(row: ProposalRow): boolean {
    return row.action === 'UPDATE' && (row.type === 'TERM' || row.type === 'STYLE');
  }

  protected edit(): void {
    const row = this.selected()[0];
    if (!row || !this.canEdit(row)) return;
    this.editing.set(row);
    this.editedValue.set(
      row.type === 'TERM' ? (row.value['translated'] ?? '') : (row.value['content'] ?? ''),
    );
  }

  protected cancelEdit(): void {
    this.editing.set(null);
  }

  protected acceptEdit(): void {
    const row = this.editing();
    if (!row || !this.editedValue().trim()) return;
    const field = row.type === 'TERM' ? 'translated' : 'content';
    const values: Readonly<Record<string, ProposalValue>> = {
      [row.id]: { [field]: this.editedValue() },
    };
    this.decide('APPLY', values);
  }

  protected reload(): void {
    this.store.load(this.novelId());
    if (this.view() === 'HANDLED') this.store.loadHandled();
  }

  protected decide(decision: Decision, values?: Readonly<Record<string, ProposalValue>>): void {
    const ids = this.selected().map((r) => r.id);
    if (!ids.length || this.working()) return;
    this.working.set(decision);
    this.notice.set(null);
    this.failure.set(null);
    const request = values
      ? this.api.decide(this.novelId(), ids.slice(0, DECIDE_LIMIT), decision, values)
      : this.api.decide(this.novelId(), ids.slice(0, DECIDE_LIMIT), decision);
    request.subscribe({
      next: ({ done, skipped }) => {
        this.working.set(null);
        this.picked.set([]);
        this.editing.set(null);
        const t = (key: string) => this.i18n.t(`novelTranslate.proposals.${key}`);
        const reasons = [...new Set(skipped.map((s) => s.reason))]
          .map((reason) => `${skipped.filter((s) => s.reason === reason).length} ${t(`skip.${reason}`)}`)
          .join(', ');
        this.notice.set(
          `${t(decision === 'APPLY' ? 'applied' : 'rejected')} ${done} ${t('unit')}.` +
            (skipped.length ? ` ${t('skippedCount')} ${skipped.length}: ${reasons}.` : ''),
        );
        this.reload();
      },
      // Giữ lựa chọn để bấm lại.
      error: (e: unknown) => {
        this.working.set(null);
        this.failure.set(extractErrorMessage(e) ?? this.i18n.t('novelTranslate.proposals.decideFailed'));
      },
    });
  }
}
