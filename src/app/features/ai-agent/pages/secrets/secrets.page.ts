import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { I18nService } from '@core/i18n/i18n.service';
import { ToastService } from '@core/notifications/toast.service';
import { ConfirmDialogService } from '@shared/ui/overlay/confirm-dialog/confirm-dialog.service';
import type { FilterPanelField } from '@shared/ui/layout/filter-panel/filter-panel.component';
import type { TableConfig, TablePage } from '@shared/ui/patterns/table/table-config.model';
import { SecretApiService } from '../../api/secret-api.service';
import type { SecretRow, SecretSearchCriteria } from '../../models/secret.model';
import { SecretsStore } from '../../stores/secrets.store';

const PAGE_SIZE = 10;
/** app-select hiện ô trống khi giá trị là null hoặc '', nên "Tất cả" cần một giá trị riêng. */
const ALL = 'ALL';

@Component({
  selector: 'ai-secrets-page',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [SecretsStore],
  templateUrl: './secrets.page.html',
  styleUrl: './secrets.page.css',
})
export class SecretsPage {
  protected readonly store = inject(SecretsStore);
  private readonly api = inject(SecretApiService);
  private readonly i18n = inject(I18nService);
  private readonly toast = inject(ToastService);
  private readonly confirm = inject(ConfirmDialogService);
  protected readonly selected = signal<SecretRow | null | undefined>(undefined);
  protected readonly categories = signal<string[]>(['GOOGLE_TTS']);
  protected readonly filterValues = signal<Record<string, unknown>>({});
  protected readonly breadcrumb = [
    { label: 'aiAgent.nav.module', routerLink: '/ai-agent' },
    { label: 'aiAgent.nav.secrets' },
  ];
  protected readonly filters = computed<FilterPanelField[]>(() => [
    { key: 'keyword', label: 'aiAgent.secrets.search', type: 'text', placeholder: 'aiAgent.secrets.searchPlaceholder' },
    {
      key: 'category',
      label: 'aiAgent.secrets.category',
      type: 'select',
      options: [
        { label: 'aiAgent.secrets.all', value: ALL },
        ...this.categories().map((category) => ({ label: category, value: category })),
      ],
    },
    {
      key: 'enabled',
      label: 'aiAgent.secrets.enabled',
      type: 'select',
      options: [
        { label: 'aiAgent.secrets.all', value: ALL },
        { label: 'aiAgent.secrets.on', value: true },
        { label: 'aiAgent.secrets.off', value: false },
      ],
    },
  ]);
  protected readonly config = computed<TableConfig<SecretRow>>(() => {
    this.i18n.language();
    return {
      rowKey: (row) => row.id,
      mobileLayout: 'cards',
      emptyTitle: 'aiAgent.secrets.empty',
      columns: [
        { key: 'secret', header: 'aiAgent.secrets.col.secret', type: 'custom', customTemplateKey: 'secret', mobilePriority: 1 },
        { key: 'category', header: 'aiAgent.secrets.category', type: 'text', value: (row) => row.category, hideBelow: 'md' },
        { key: 'enabled', header: 'aiAgent.secrets.enabled', type: 'custom', customTemplateKey: 'enabled' },
        { key: 'usage', header: 'aiAgent.secrets.usage', type: 'custom', customTemplateKey: 'usage', mobilePriority: 2 },
        { key: 'tts', header: 'aiAgent.secrets.keyStatus', type: 'custom', customTemplateKey: 'tts', hideBelow: 'lg' },
        { key: 'actions', header: 'aiAgent.secrets.actions', type: 'custom', customTemplateKey: 'actions', align: 'end', mobilePriority: 3 },
      ],
    };
  });

  constructor() {
    this.store.load({ page: 0, size: PAGE_SIZE });
    this.api.categories().subscribe({
      next: (categories) => this.categories.set([...new Set([...categories, 'GOOGLE_TTS'])].sort()),
      error: () => this.toast.error('aiAgent.secrets.categoriesLoadFailed'),
    });
  }

  protected onFilter(values: Record<string, unknown>): void {
    this.filterValues.set(values);
    this.load({ ...values, page: 0, size: PAGE_SIZE });
  }

  protected onPage(page: TablePage): void {
    this.load({ ...this.filterValues(), page: page.page, size: page.size });
  }

  protected add(): void {
    this.selected.set(null);
  }

  protected edit(secret: SecretRow): void {
    this.selected.set(secret);
  }

  protected async onToggle(secret: SecretRow): Promise<void> {
    const enabled = !secret.enabled;
    const confirmed = await this.confirm.confirm({
      title: enabled ? 'aiAgent.secrets.enableConfirmTitle' : 'aiAgent.secrets.disableConfirmTitle',
      message: this.i18n.t(enabled ? 'aiAgent.secrets.enableConfirm' : 'aiAgent.secrets.disableConfirm').replace('{name}', secret.name),
      confirmText: enabled ? 'aiAgent.secrets.enable' : 'aiAgent.secrets.disable',
      cancelText: 'aiAgent.secrets.cancel',
      variant: enabled ? 'default' : 'warning',
    });
    if (confirmed) await this.store.setEnabled(secret, enabled);
  }

  protected async onDelete(secret: SecretRow): Promise<void> {
    const warningKey = secret.category === 'GOOGLE_TTS'
      ? 'aiAgent.secrets.deleteWarningTts'
      : 'aiAgent.secrets.deleteWarningOther';
    const confirmed = await this.confirm.confirm({
      title: 'aiAgent.secrets.deleteConfirmTitle',
      message: this.i18n.t(warningKey).replace('{name}', secret.name),
      confirmText: 'aiAgent.secrets.delete',
      cancelText: 'aiAgent.secrets.cancel',
      variant: 'danger',
    });
    if (confirmed) await this.store.remove(secret.id);
  }

  protected onSaved(): void {
    this.selected.set(undefined);
    this.store.load();
  }

  protected ttsUsage(row: SecretRow): string {
    return row.category === 'GOOGLE_TTS' && row.tts ? `${row.tts.used} / ${row.tts.limit}` : '—';
  }

  protected ttsStatus(row: SecretRow): string {
    if (row.category !== 'GOOGLE_TTS' || !row.tts) return '—';
    if (row.tts.status === 'EXHAUSTED') {
      return `${this.i18n.t('aiAgent.secrets.exhaustedUntil')} ${new Date(row.tts.resetAt).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })}`;
    }
    return this.i18n.t(`aiAgent.secrets.status.${row.tts.status}`);
  }

  protected usagePercent(row: SecretRow): number {
    if (!row.tts || row.tts.limit <= 0) return 0;
    return Math.min(100, Math.max(0, (row.tts.used / row.tts.limit) * 100));
  }

  private load(values: Record<string, unknown>): void {
    const criteria: SecretSearchCriteria = {
      page: Number(values['page'] ?? 0),
      size: Number(values['size'] ?? PAGE_SIZE),
      category: typeof values['category'] === 'string' && values['category'] !== ALL ? values['category'] : undefined,
      keyword: typeof values['keyword'] === 'string' ? values['keyword'] : undefined,
      enabled: typeof values['enabled'] === 'boolean' ? values['enabled'] : undefined,
    };
    this.store.load(criteria);
  }
}
