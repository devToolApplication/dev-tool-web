import { BreakpointObserver } from '@angular/cdk/layout';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { map } from 'rxjs';
import { I18nService } from '@core/i18n/i18n.service';
import { PermissionService } from '@core/auth/permission.service';
import type { FilterPanelField } from '@shared/ui/layout/filter-panel/filter-panel.component';
import { ConfirmDialogService } from '@shared/ui/overlay/confirm-dialog/confirm-dialog.service';
import type { TablePage } from '@shared/ui/patterns/table/table-config.model';
import type { ToggleSwitch } from '@shared/ui/primitives/toggle-switch/toggle-switch';
import { DEFAULT_MARKET_SOURCE, INSTRUMENT_SYNC } from '../../models/instrument/instrument.model';
import type { Instrument, InstrumentFees, InstrumentSync, MarketSource } from '../../models/instrument/instrument.model';
import { InstrumentsStore } from '../../stores/instruments.store';
import { interpolate } from '../../utils/interpolate';
import { needsAttention, buildInstrumentsTableConfig, syncVariant } from './instruments.vm';

@Component({
  selector: 'tb-instruments-page',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [InstrumentsStore],
  templateUrl: './instruments.page.html',
  styleUrl: './instruments.page.css',
})
export class InstrumentsPage {
  protected readonly store = inject(InstrumentsStore);
  private readonly i18n = inject(I18nService);
  private readonly permissions = inject(PermissionService);
  private readonly confirm = inject(ConfirmDialogService);

  protected readonly narrow = toSignal(inject(BreakpointObserver).observe('(max-width: 1279.98px)').pipe(map((s) => s.matches)), { initialValue: false });
  /** ADMIN: thêm, bật/tắt, sửa phí. OPERATOR: chỉ tải lại. VIEWER: chỉ xem. */
  protected readonly canAdmin = computed(() => this.permissions.has('TRADE_BOT_CONFIG_WRITE'));
  protected readonly canResync = computed(() => this.permissions.has('TRADE_BOT_RUNTIME_OPERATE'));
  protected readonly selectedId = signal<string | null>(null);
  protected readonly selected = computed(() => this.store.rows().find((r) => r.id === this.selectedId()) ?? null);
  protected readonly addOpen = signal(false);
  protected readonly addSource = signal<MarketSource>(DEFAULT_MARKET_SOURCE);
  /** Gợi ý tag cho hộp thoại Sửa phí: tập tag không trùng từ các coin đang hiển thị. */
  protected readonly tagOptions = computed(() => [...new Set(this.store.rows().flatMap((r) => r.tags))].sort());
  protected readonly feesFor = signal<Instrument | null>(null);
  protected readonly resyncFor = signal<Instrument | null>(null);
  protected readonly q = signal('');
  protected readonly sync = signal<InstrumentSync | null>(null);
  protected readonly variant = syncVariant;
  protected readonly config = computed(() => {
    this.i18n.language();
    return buildInstrumentsTableConfig((k) => this.i18n.t(k));
  });
  protected readonly filters: FilterPanelField[] = [
    { key: 'q', label: 'tradeBot.instruments.filter.q', type: 'text', placeholder: 'tradeBot.instruments.filter.qPlaceholder' },
    { key: 'syncState', label: 'tradeBot.instruments.filter.sync', type: 'select', placeholder: 'tradeBot.common.all', options: [{ label: 'tradeBot.common.all', value: null }, ...INSTRUMENT_SYNC.map((s) => ({ label: `tradeBot.instruments.sync.${s}`, value: s }))] },
  ];
  protected readonly initialFilterValues = { q: '', syncState: null };
  protected readonly filterValues = computed(() => ({ q: this.q(), syncState: this.sync() }));
  protected readonly attention = computed(() => needsAttention(this.store.rows()));
  protected readonly summary = computed(() => {
    this.i18n.language();
    const s = this.store.stats();
    return s ? interpolate(this.i18n.t('tradeBot.instruments.summary'), { active: s.active, total: s.total }) : 'tradeBot.instruments.subtitle';
  });
  protected readonly adminOnlyReason = computed(() => (this.canAdmin() ? undefined : this.i18n.t('tradeBot.instruments.adminOnly')));

  constructor() {
    this.reload(0);
  }

  protected openLabel(i: Instrument): string {
    return interpolate(this.i18n.t('tradeBot.instruments.open'), { symbol: i.symbol });
  }

  protected toggleLabel(i: Instrument): string {
    return interpolate(this.i18n.t('tradeBot.instruments.toggleLabel'), { symbol: i.symbol });
  }

  /** Công tắc giữ state nội bộ: sau xác nhận/huỷ/hoàn tác phải ghi lại giá trị của store để không lệch. */
  protected async onToggle(i: Instrument, next: boolean | null, sw: ToggleSwitch): Promise<void> {
    if (next === null || !this.canAdmin()) return;
    const ok = await this.confirm.confirm({
      title: next ? 'tradeBot.instruments.enableConfirm.title' : 'tradeBot.instruments.disableConfirm.title',
      message: next ? 'tradeBot.instruments.enableConfirm.message' : 'tradeBot.instruments.disableConfirm.message',
      confirmText: next ? 'tradeBot.instruments.enable' : 'tradeBot.instruments.disable',
      variant: next ? 'default' : 'danger',
    });
    if (ok) await this.store.toggle(i.id, next);
    sw.writeValue(this.store.rows().find((r) => r.id === i.id)?.active ?? i.active);
  }

  protected onFilters(v: Record<string, unknown>): void {
    this.q.set(((v['q'] as string) ?? '').trim());
    this.sync.set((v['syncState'] as InstrumentSync | null) || null);
    this.reload(0);
  }

  protected onReset(): void {
    this.q.set('');
    this.sync.set(null);
    this.reload(0);
  }

  protected onPage(p: TablePage): void {
    this.reload(p.page);
  }

  protected select(i: Instrument): void {
    this.selectedId.set(i.id);
  }

  protected closeDetail(): void {
    this.selectedId.set(null);
  }

  protected openAdd(): void {
    this.store.clearErrors();
    this.store.loadSymbols('', this.addSource());
    this.addOpen.set(true);
  }

  protected onAddSource(source: MarketSource): void {
    this.addSource.set(source);
    this.store.clearErrors();
    this.store.loadSymbols('', source);
  }

  protected onAdd(symbol: string): void {
    this.store.add(symbol, () => this.addOpen.set(false), this.addSource());
  }

  protected openFees(i: Instrument): void {
    this.store.clearErrors();
    this.feesFor.set(i);
  }

  protected onFees(e: { id: string; fees: InstrumentFees }): void {
    this.store.updateFees(e.id, e.fees, () => this.feesFor.set(null));
  }

  protected openResync(i: Instrument): void {
    this.store.clearErrors();
    this.resyncFor.set(i);
  }

  protected onResync(e: { id: string; from: string }): void {
    this.store.resync(e.id, e.from, () => this.resyncFor.set(null));
  }

  private reload(page: number): void {
    this.store.load({ q: this.q() || null, syncState: this.sync(), page });
  }
}
