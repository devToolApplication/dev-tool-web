import { TestBed } from '@angular/core/testing';
import { describe, expect, it, vi } from 'vitest';
import { TradeBotModule } from '../../../trade-bot.module';
import { AddInstrumentDialog } from './add-instrument.dialog';
import { ResyncDialog } from './resync.dialog';

describe('AddInstrumentDialog', () => {
  const make = () => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ imports: [TradeBotModule] });
    const f = TestBed.createComponent(AddInstrumentDialog);
    f.componentRef.setInput('visible', true);
    f.componentRef.setInput('options', ['BNBUSDT', 'SOLUSDT']);
    f.detectChanges();
    return { f, c: f.componentInstance as unknown as { symbol: { set(v: string): void }; submit(): void } };
  };

  it('mã ngoài danh sách → không phát confirm; mã trong danh sách → phát chữ HOA', () => {
    const { f, c } = make();
    const confirm = vi.fn();
    f.componentInstance.confirm.subscribe(confirm);
    c.symbol.set('BT');
    c.submit();
    expect(confirm).not.toHaveBeenCalled();
    c.symbol.set(' solusdt ');
    c.submit();
    expect(confirm).toHaveBeenCalledWith('SOLUSDT');
  });

  it('lỗi từ máy chủ (SYMBOL_NOT_FOUND) hiện ngay dưới ô nhập và dialog vẫn mở', () => {
    const { f } = make();
    f.componentRef.setInput('serverError', 'Binance không có cặp FAKEUSDT');
    f.detectChanges();
    expect(document.body.textContent).toContain('Binance không có cặp FAKEUSDT');
    expect(f.componentInstance.visible()).toBe(true);
  });
});

describe('ResyncDialog', () => {
  it('chưa chọn ngày hoặc ngày tương lai → không phát confirm; ngày hợp lệ → phát', () => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ imports: [TradeBotModule] });
    const f = TestBed.createComponent(ResyncDialog);
    f.componentRef.setInput('instrument', { id: 'BTCUSDT', symbol: 'BTCUSDT' });
    f.componentRef.setInput('visible', true);
    f.detectChanges();
    const c = f.componentInstance as unknown as { from: { set(v: Date | null): void }; submit(id: string): void };
    const confirm = vi.fn();
    f.componentInstance.confirm.subscribe(confirm);
    c.from.set(null);
    c.submit('BTCUSDT');
    c.from.set(new Date(2999, 0, 1));
    c.submit('BTCUSDT');
    expect(confirm).not.toHaveBeenCalled();
    c.from.set(new Date(2025, 2, 1));
    c.submit('BTCUSDT');
    expect(confirm).toHaveBeenCalledWith({ id: 'BTCUSDT', from: '2025-03-01' });
  });
});
