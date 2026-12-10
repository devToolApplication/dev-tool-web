import { TestBed } from '@angular/core/testing';
import { throwError, of } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { InstrumentsApiService } from '../api/instruments-api.service';
import { RulesApiService } from '../api/rules-api.service';
import { TradeChartsApiService } from '../api/trade-charts-api.service';
import { CHART_TF_MS } from '../models/chart/chart.model';
import type { PreviewResult } from '../models/rule/rule.model';
import { RulePreviewStore } from './rule-preview.store';

const DAY = 86_400_000;
const result: PreviewResult = {
  matches: 5, scannedBars: 1100, durationMs: 90, strongestFilter: 'vol.spike', points: {}, pivots: [],
  branches: [
    { alias: 'entry', kind: 'event', tf: 'H4', evaluator: 'all_of', description: 'Vào lệnh', depth: 0, matches: 5 },
    { alias: 'rej.touch', kind: 'event', tf: 'H4', evaluator: 'zone_touch', description: 'Chạm', depth: 1, matches: 12 },
  ],
};

function setup() {
  const svc = { previewRule: vi.fn().mockReturnValue(of(result)), previewSetup: vi.fn().mockReturnValue(of(result)) };
  TestBed.configureTestingModule({ providers: [RulePreviewStore, { provide: RulesApiService, useValue: svc }, { provide: TradeChartsApiService, useValue: { getCandles: () => of([]) } }, { provide: InstrumentsApiService, useValue: { searchInstruments: () => of({ items: [{ symbol: 'BTCUSDT' }, { symbol: 'ETHUSDT' }] }) } }] });
  return { store: TestBed.inject(RulePreviewStore), svc };
}
const range = (tf: 'M15' | 'H4', days: number) => ({ instrumentId: 'BTCUSDT', tf, from: 0, to: days * DAY });

describe('RulePreviewStore', () => {
  it('loadCoins nạp danh sách mã từ API instruments', () => {
    const { store } = setup();
    store.loadCoins();
    expect(store.coins()).toEqual(['BTCUSDT', 'ETHUSDT']);
  });

  it('spec lỗi cú pháp → previewRule không được gọi, isStale true khi đã có kết quả cũ, báo đúng dòng', () => {
    const { store, svc } = setup();
    store.run({ ...range('H4', 180), spec: {} });
    expect(store.result()).toEqual(result);
    svc.previewRule.mockClear();
    store.runFromText('{\n  "a": 1,\n  "b": ,\n}', range('H4', 180));
    expect(svc.previewRule).not.toHaveBeenCalled();
    expect(store.isStale()).toBe(true);
    expect(store.result()).toEqual(result);
    expect(store.syntaxError()?.line).toBe(3);
  });

  it('khoảng 6 tháng H4 (≈ 1100 nến) → gửi; M15 hai năm → rangeTooLarge, không gửi', () => {
    const { store, svc } = setup();
    expect((180 * DAY) / CHART_TF_MS.H4).toBeLessThan(5000);
    store.run({ ...range('H4', 180), spec: { a: 1 } });
    expect(svc.previewRule).toHaveBeenCalledTimes(1);
    svc.previewRule.mockClear();
    store.run({ ...range('M15', 730), spec: { a: 1 } });
    expect(svc.previewRule).not.toHaveBeenCalled();
    expect(store.error()).toBe('tradeBot.preview.rangeTooLarge');
  });

  it('kết quả mới bật hết lớp phủ; toggle tắt/bật một nhánh', () => {
    const { store } = setup();
    store.run({ ...range('H4', 30), spec: {} });
    expect([...store.visible()]).toEqual(['entry', 'rej.touch']);
    store.toggle('rej.touch');
    expect(store.visible().has('rej.touch')).toBe(false);
    store.toggle('rej.touch');
    expect(store.visible().has('rej.touch')).toBe(true);
  });

  it('API lỗi → giữ kết quả cũ, đánh dấu cũ, hiện lỗi', () => {
    const { store, svc } = setup();
    store.run({ ...range('H4', 30), spec: {} });
    svc.previewRule.mockReturnValue(throwError(() => ({ error: { errorMessage: 'Engine bận' } })));
    store.run({ ...range('H4', 30), spec: {} });
    expect(store.result()).toEqual(result);
    expect(store.isStale()).toBe(true);
    expect(store.error()).toBeTruthy();
  });

  it('target setup gọi previewSetup', () => {
    const { store, svc } = setup();
    store.run({ ...range('H4', 30), spec: {}, target: 'setup' });
    expect(svc.previewSetup).toHaveBeenCalledTimes(1);
    expect(svc.previewRule).not.toHaveBeenCalled();
  });
});
