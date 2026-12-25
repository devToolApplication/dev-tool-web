import { BreakpointObserver } from '@angular/cdk/layout';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { PermissionService } from '@core/auth/permission.service';
import { ConfirmDialogService } from '@shared/ui/overlay/confirm-dialog/confirm-dialog.service';
import { TRADE_BOT_REALTIME } from '../../../../core/integrations/stomp/realtime-client';
import { InstrumentsApiService } from '../../api/instruments-api.service';
import { TradeChartsApiService } from '../../api/trade-charts-api.service';
import type { Instrument } from '../../models/instrument/instrument.model';
import { InstrumentDetailComponent } from './panels/instrument-detail.component';
import { ChartStore } from '../../stores/chart.store';
import { FakeRealtime } from '../../testing/fake-realtime';
import { TradeBotModule } from '../../trade-bot.module';
import { InstrumentsPage } from './instruments.page';

const inst = (id: string, over: Partial<Instrument> = {}): Instrument => ({ id, symbol: id, exchange: 'Binance Futures', active: true, syncState: 'OK', monthsDone: 30, monthsTotal: 30, historyMonths: 30, lastClosedCandleAt: Date.UTC(2026, 0, 1, 15, 0), lagMinutes: 0, feePct: 0.04, slippagePct: 0.03, tags: [], stale: false, lastError: null, gapsConfirmed: [], ...over });

/** jsdom không có matchMedia; biểu đồ trong khung chi tiết cần nó. */
function ensureMatchMedia(): void {
  if (typeof window.matchMedia === 'function') return;
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: (q: string) => ({ matches: false, media: q, addEventListener: () => undefined, removeEventListener: () => undefined, addListener: () => undefined, removeListener: () => undefined }),
  });
}

function setup(perms: string[], narrow = false, confirmResult: boolean | null = null, setActive: () => unknown = () => of(inst('BTCUSDT', { active: false })), items: Instrument[] = [inst('BTCUSDT'), inst('ETHUSDT', { active: false, syncState: 'ERROR', lastError: '429' })]) {
  ensureMatchMedia();
  TestBed.resetTestingModule();
  const api = {
    searchInstruments: vi.fn().mockReturnValue(of({ items, page: 0, size: 20, totalElements: 2, totalPages: 1, counts: null })),
    getStats: vi.fn().mockReturnValue(of({ active: 1, total: 2, backfilling: 0, stale: 0, errors: 1 })),
    setActive: vi.fn().mockImplementation(setActive),
  };
  TestBed.configureTestingModule({
    imports: [TradeBotModule],
    providers: [
      provideRouter([]),
      { provide: PermissionService, useValue: { has: (p: string) => perms.includes(p) } },
      { provide: TRADE_BOT_REALTIME, useValue: new FakeRealtime() },
      { provide: InstrumentsApiService, useValue: api },
      ...(confirmResult === null ? [] : [{ provide: ConfirmDialogService, useValue: { confirm: vi.fn().mockResolvedValue(confirmResult) } }]),
      { provide: TradeChartsApiService, useValue: { getCandles: () => of([]) } },
      { provide: BreakpointObserver, useValue: { observe: () => of({ matches: narrow, breakpoints: {} }) } },
    ],
  });
  const f = TestBed.createComponent(InstrumentsPage);
  f.detectChanges();
  return { f, el: f.nativeElement as HTMLElement, api };
}

const ADMIN = ['TRADE_BOT_READ', 'TRADE_BOT_CONFIG_WRITE', 'TRADE_BOT_RUNTIME_OPERATE'];
const OPERATOR = ['TRADE_BOT_READ', 'TRADE_BOT_RUNTIME_OPERATE'];
const VIEWER = ['TRADE_BOT_READ'];

describe('InstrumentsPage', () => {
  const detailText = (el: HTMLElement, f: ReturnType<typeof setup>['f']) => {
    (f.componentInstance as unknown as { select(i: Instrument): void }).select(inst('BTCUSDT'));
    f.detectChanges();
    return el.querySelector('tb-instrument-detail')?.textContent ?? '';
  };

  it('đầu trang: số coin đang bật và khối Cần xử lý', () => {
    const { el } = setup(ADMIN);
    expect(el.textContent).toContain('1 / 2 coin đang bật');
    const box = el.querySelector('tb-instrument-attention');
    expect(box?.textContent).toContain('Cần xử lý (1)');
    expect(box?.textContent).toContain('ETHUSDT');
  });

  it('công tắc không lặp nhãn nhìn thấy, nút ⋯ có tên đọc được', () => {
    const { el } = setup(ADMIN);
    expect(el.textContent).not.toContain('Bật BTCUSDT');
    expect(el.querySelector('button[aria-label="Mở BTCUSDT"]')).not.toBeNull();
  });

  it('chip đồng bộ tải lại page 0; nút dòng mở đúng coin', () => {
    const { el, f, api } = setup(ADMIN);
    (f.componentInstance as unknown as { onSyncPicked(value: string): void }).onSyncPicked('ERROR');
    expect(api.searchInstruments.mock.calls.at(-1)?.[0]).toMatchObject({ syncState: 'ERROR', page: 0 });
    el.querySelector<HTMLButtonElement>('button[aria-label="Mở BTCUSDT"]')?.click();
    f.detectChanges();
    expect(el.querySelector('aside tb-instrument-detail')).not.toBeNull();
  });

  it('ADMIN: công tắc bật được, có nút Thêm coin; chi tiết có Sửa phí', () => {
    const { el, f } = setup(ADMIN);
    const sw = el.querySelector('button[role=switch]') as HTMLButtonElement;
    expect(sw.disabled).toBe(false);
    expect(sw.getAttribute('aria-label')).toBe('Bật BTCUSDT');
    expect(el.querySelector('tb-add-instrument-dialog')).not.toBeNull();
    expect(detailText(el, f)).toContain('Sửa phí');
  });

  it('OPERATOR: chi tiết có Tải lại từ… nhưng công tắc bị khoá kèm lý do; không có Thêm coin / Sửa phí', () => {
    const { el, f } = setup(OPERATOR);
    const text = detailText(el, f);
    expect(text).toContain('Tải lại từ…');
    expect(text).not.toContain('Sửa phí');
    const sw = el.querySelector('button[role=switch]') as HTMLButtonElement;
    expect(sw.disabled).toBe(true);
    expect(sw.closest('span[title]')?.getAttribute('title')).toContain('quản trị viên');
    expect(el.querySelector('tb-add-instrument-dialog')).toBeNull();
  });

  it('VIEWER: chỉ xem — không có hành động nào, công tắc bị khoá', () => {
    const { el, f } = setup(VIEWER);
    const text = detailText(el, f);
    expect(text).not.toContain('Tải lại từ…');
    expect(text).not.toContain('Sửa phí');
    expect((el.querySelector('button[role=switch]') as HTMLButtonElement).disabled).toBe(true);
  });

  it('bấm dòng ≥ 1280 mở khung chi tiết bên phải; < 1280 dùng drawer', () => {
    const wide = setup(ADMIN);
    (wide.f.componentInstance as unknown as { select(i: Instrument): void }).select(inst('BTCUSDT'));
    wide.f.detectChanges();
    expect(wide.el.querySelector('aside tb-instrument-detail')).not.toBeNull();
    const narrow = setup(ADMIN, true);
    expect(narrow.el.querySelector('aside tb-instrument-detail')).toBeNull();
    expect(narrow.el.querySelector('app-drawer')).not.toBeNull();
  });
  it('khung chi tiết nạp nến bằng id đầy đủ <SOURCE>:<SYMBOL>, không dùng mã ngắn (BE trả 400)', () => {
    const row = inst('BINANCE_UM:BTCUSDT', { symbol: 'BTCUSDT' });
    const { f } = setup(ADMIN, false, null, () => of(row), [row]);
    (f.componentInstance as unknown as { select(i: Instrument): void }).select(row);
    f.detectChanges();
    const store = f.debugElement.query(By.directive(InstrumentDetailComponent)).injector.get(ChartStore);
    expect(store.instrumentId()).toBe('BINANCE_UM:BTCUSDT');
  });
  it('gợi ý tag của hộp thoại Sửa phí là tập tag không trùng từ các coin đang có', () => {
    const rows = [inst('BTCUSDT', { tags: ['major', 'liquid'] }), inst('ETHUSDT', { tags: ['major', 'alt'] })];
    const { f } = setup(ADMIN, false, null, () => of(rows[0]), rows);
    expect((f.componentInstance as unknown as { tagOptions(): string[] }).tagOptions()).toEqual(['alt', 'liquid', 'major']);
  });
  it('huỷ xác nhận → công tắc trả về đúng trạng thái của store, không gọi API', async () => {
    const { f, el, api } = setup(ADMIN, false, false);
    const sw = el.querySelector('button[role=switch]') as HTMLButtonElement;
    expect(sw.getAttribute('aria-checked')).toBe('true');
    sw.click();
    await f.whenStable();
    f.detectChanges();
    expect(api.setActive).not.toHaveBeenCalled();
    expect((el.querySelector('button[role=switch]') as HTMLButtonElement).getAttribute('aria-checked')).toBe('true');
  });

  it('API lỗi trả lời ngay cùng nhịp → công tắc về trạng thái cũ (không kẹt ở trạng thái lạc quan)', async () => {
    const { f, el, api } = setup(ADMIN, false, true, () => throwError(() => new Error('x')));
    const sw = el.querySelector('button[role=switch]') as HTMLButtonElement;
    sw.click();
    await f.whenStable();
    f.detectChanges();
    expect(api.setActive).toHaveBeenCalled();
    expect((el.querySelector('button[role=switch]') as HTMLButtonElement).getAttribute('aria-checked')).toBe('true');
  });
});
