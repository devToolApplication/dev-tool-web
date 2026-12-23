import { DestroyRef, Injectable, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { extractErrorCode, extractErrorMessage } from '@core/http/error-message';
import { ToastService } from '@core/notifications/toast.service';
import { I18nService } from '@core/i18n/i18n.service';
import { InstrumentsApiService } from '../api/instruments-api.service';
import { DEFAULT_MARKET_SOURCE } from '../models/instrument/instrument.model';
import type { Instrument, InstrumentFees, InstrumentSearchCriteria, InstrumentStats, MarketSource } from '../models/instrument/instrument.model';
import { INSTRUMENTS_PAGE_SIZE } from '../pages/instruments/instruments.vm';

const SYMBOL_SEARCH_DEBOUNCE_MS = 250;
/** Còn coin đang tải lịch sử thì hỏi lại BE theo nhịp này (BE không đẩy tiến độ qua websocket). */
export const BACKFILL_POLL_MS = 5000;

/** Coin và dữ liệu: danh sách phân trang, thống kê, bật/tắt lạc quan có hoàn tác, thêm coin, phí, tải lại. */
@Injectable()
export class InstrumentsStore {
  private readonly api = inject(InstrumentsApiService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly toast = inject(ToastService);
  private readonly i18n = inject(I18nService);
  private seq = 0;
  private criteria: InstrumentSearchCriteria = {};

  private readonly _rows = signal<readonly Instrument[]>([]);
  readonly rows = this._rows.asReadonly();
  private readonly _page = signal({ page: 0, size: INSTRUMENTS_PAGE_SIZE, totalElements: 0 });
  readonly page = this._page.asReadonly();
  private readonly _stats = signal<InstrumentStats | null>(null);
  readonly stats = this._stats.asReadonly();
  private readonly _statsError = signal<string | null>(null);
  readonly statsError = this._statsError.asReadonly();
  private readonly _isLoading = signal(false);
  readonly isLoading = this._isLoading.asReadonly();
  private readonly _error = signal<string | null>(null);
  readonly error = this._error.asReadonly();
  private readonly _hasLoaded = signal(false);
  readonly hasLoaded = this._hasLoaded.asReadonly();
  /** Mã coin đang chờ API bật/tắt (khoá công tắc để không bấm chồng). */
  private readonly _pending = signal<ReadonlySet<string>>(new Set());
  readonly pending = this._pending.asReadonly();
  private readonly _isSaving = signal(false);
  readonly isSaving = this._isSaving.asReadonly();
  /** Lỗi hiện ngay dưới ô nhập của dialog Thêm coin. */
  private readonly _addError = signal<string | null>(null);
  readonly addError = this._addError.asReadonly();
  private readonly _formError = signal<string | null>(null);
  readonly formError = this._formError.asReadonly();
  /** Mã sàn còn có thể thêm (BE đã loại các mã có sẵn) cho ô chọn của dialog Thêm coin. */
  private readonly _symbolOptions = signal<readonly string[]>([]);
  readonly symbolOptions = this._symbolOptions.asReadonly();
  private readonly _symbolsLoading = signal(false);
  readonly symbolsLoading = this._symbolsLoading.asReadonly();
  private readonly _symbolsError = signal<string | null>(null);
  readonly symbolsError = this._symbolsError.asReadonly();
  private symbolSeq = 0;
  private symbolTimer: ReturnType<typeof setTimeout> | null = null;
  private pollTimer: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    this.destroyRef.onDestroy(() => this.stopPoll());
  }

  load(c: InstrumentSearchCriteria = this.criteria): void {
    this.criteria = c;
    const seq = ++this.seq;
    this._isLoading.set(true);
    this._error.set(null);
    this.stopPoll();
    this.api.searchInstruments({ ...c, size: INSTRUMENTS_PAGE_SIZE }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (p) => {
        if (seq !== this.seq) return;
        this._rows.set(p.items);
        this._page.set({ page: p.page, size: p.size, totalElements: p.totalElements });
        this._isLoading.set(false);
        this._hasLoaded.set(true);
        this.schedulePoll();
      },
      error: (e: unknown) => {
        if (seq !== this.seq) return;
        this._rows.set([]);
        this._error.set(extractErrorMessage(e) ?? 'tradeBot.instruments.loadFailed');
        this._isLoading.set(false);
        this._hasLoaded.set(true);
      },
    });
    this.loadStats();
  }

  /** Nạp danh sách mã theo tiền tố ngay lập tức; kết quả của lần gọi cũ bị bỏ. */
  loadSymbols(prefix: string, source: MarketSource = DEFAULT_MARKET_SOURCE): void {
    const seq = ++this.symbolSeq;
    this._symbolsLoading.set(true);
    this._symbolsError.set(null);
    this.api.searchSymbols(prefix, undefined, source).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (symbols) => {
        if (seq !== this.symbolSeq) return;
        this._symbolOptions.set(symbols);
        this._symbolsLoading.set(false);
      },
      error: (e: unknown) => {
        if (seq !== this.symbolSeq) return;
        this._symbolOptions.set([]);
        this._symbolsError.set(extractErrorMessage(e) ?? 'tradeBot.instruments.symbolsLoadFailed');
        this._symbolsLoading.set(false);
      },
    });
  }

  /** Gõ tìm mã: chờ {@link SYMBOL_SEARCH_DEBOUNCE_MS} ms sau lần gõ cuối rồi mới gọi API. */
  searchSymbols(prefix: string, source: MarketSource = DEFAULT_MARKET_SOURCE): void {
    if (this.symbolTimer) clearTimeout(this.symbolTimer);
    this.symbolTimer = setTimeout(() => this.loadSymbols(prefix, source), SYMBOL_SEARCH_DEBOUNCE_MS);
  }

  loadStats(): void {
    this._statsError.set(null);
    this.api.getStats().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: (s) => this._stats.set(s), error: (e: unknown) => this._statsError.set(extractErrorMessage(e) ?? 'tradeBot.instruments.statsFailed') });
  }

  /** Bật/tắt: cập nhật ngay; API lỗi thì trả về trạng thái cũ và báo bằng toast. */
  /** Bật/tắt lạc quan; promise xong khi API trả lời (thành công hoặc đã hoàn tác) để UI đồng bộ lại công tắc. */
  toggle(id: string, active: boolean): Promise<void> {
    const before = this.rows().find((r) => r.id === id);
    if (!before || before.active === active || this.pending().has(id)) return Promise.resolve();
    this.patch(id, { active });
    this.setPending(id, true);
    return new Promise<void>((resolve) => {
      this.api.setActive(id, active).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: (updated) => {
          this.setPending(id, false);
          this.patch(id, updated);
          this.loadStats();
          this.schedulePoll();
          resolve();
        },
        error: (e: unknown) => {
          this.setPending(id, false);
          this.patch(id, { active: before.active });
          this.toast.error(extractErrorMessage(e) ?? this.i18n.t('tradeBot.instruments.toggleFailed'));
          resolve();
        },
      });
    });
  }

  /** Thêm coin; `SYMBOL_NOT_FOUND` hiện tại ô nhập và dialog giữ nguyên. */
  add(symbol: string, onDone: () => void, source: MarketSource = DEFAULT_MARKET_SOURCE): void {
    this._isSaving.set(true);
    this._addError.set(null);
    this.api.addInstrument(symbol.trim().toUpperCase(), source).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        this._isSaving.set(false);
        this.load();
        onDone();
      },
      error: (e: unknown) => {
        this._isSaving.set(false);
        this._addError.set(extractErrorCode(e) === 'SYMBOL_NOT_FOUND' ? (extractErrorMessage(e) ?? 'tradeBot.instruments.symbolNotFound') : (extractErrorMessage(e) ?? 'tradeBot.instruments.addFailed'));
      },
    });
  }

  updateFees(id: string, fees: InstrumentFees, onDone: () => void): void {
    this._isSaving.set(true);
    this._formError.set(null);
    this.api.updateFees(id, fees).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (u) => {
        this._isSaving.set(false);
        this.patch(id, u);
        onDone();
      },
      error: (e: unknown) => {
        this._isSaving.set(false);
        this._formError.set(extractErrorMessage(e) ?? 'tradeBot.instruments.feesFailed');
      },
    });
  }

  resync(id: string, from: string, onDone: () => void): void {
    this._isSaving.set(true);
    this._formError.set(null);
    this.api.resync(id, from).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (u) => {
        this._isSaving.set(false);
        this.patch(id, u);
        this.loadStats();
        this.schedulePoll();
        onDone();
      },
      error: (e: unknown) => {
        this._isSaving.set(false);
        this._formError.set(extractErrorMessage(e) ?? 'tradeBot.instruments.resyncFailed');
      },
    });
  }

  clearErrors(): void {
    this._addError.set(null);
    this._formError.set(null);
  }

  private schedulePoll(): void {
    this.stopPoll();
    if (this.rows().some((r) => r.syncState === 'BACKFILLING')) this.pollTimer = setTimeout(() => this.refresh(), BACKFILL_POLL_MS);
  }

  private stopPoll(): void {
    if (this.pollTimer) clearTimeout(this.pollTimer);
    this.pollTimer = null;
  }

  /** Nạp lại âm thầm: không bật khung loading, lỗi thì giữ dữ liệu cũ và thử lại sau. */
  private refresh(): void {
    const seq = this.seq;
    this.api.searchInstruments({ ...this.criteria, size: INSTRUMENTS_PAGE_SIZE }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (p) => {
        if (seq !== this.seq) return;
        // Coin đang chờ BE trả lời bật/tắt giữ dòng hiện tại để công tắc không nhảy lại.
        const current = new Map(this.rows().map((r) => [r.id, r]));
        this._rows.set(p.items.map((i) => (this.pending().has(i.id) ? (current.get(i.id) ?? i) : i)));
        this._page.set({ page: p.page, size: p.size, totalElements: p.totalElements });
        this.loadStats();
        this.schedulePoll();
      },
      error: () => {
        if (seq === this.seq) this.schedulePoll();
      },
    });
  }

  private patch(id: string, p: Partial<Instrument>): void {
    this._rows.update((list) => list.map((r) => (r.id === id ? { ...r, ...p } : r)));
  }

  private setPending(id: string, on: boolean): void {
    this._pending.update((s) => {
      const n = new Set(s);
      if (on) n.add(id);
      else n.delete(id);
      return n;
    });
  }
}
