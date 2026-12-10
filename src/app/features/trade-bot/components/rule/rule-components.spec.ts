import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { I18nService } from '@core/i18n/i18n.service';
import { of } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { PRICE_CHART_ADAPTER_FACTORY } from '@shared/ui/patterns/price-chart/price-chart.component';
import { InstrumentsApiService } from '../../api/instruments-api.service';
import { RulesApiService } from '../../api/rules-api.service';
import { TradeChartsApiService } from '../../api/trade-charts-api.service';
import type { Branch, PreviewResult } from '../../models/rule/rule.model';
import { TradeBotModule } from '../../trade-bot.module';
import { RuleBranchListComponent } from './rule-branch-list.component';
import { RulePreviewPanelComponent } from './rule-preview-panel.component';

const adapter = { applyPalette() {}, setBars() {}, setMarkers() {}, setLines() {}, setBands() {}, setOverlays() {}, setVerticals() {}, setSubPanes() {}, setUtc() {}, setHeight() {}, destroy() {} };
const branches: Branch[] = [
  { alias: 'entry', kind: 'event', tf: 'H4', evaluator: 'all_of', description: 'Vào lệnh', depth: 0, matches: 5 },
  { alias: 'rej.touch', kind: 'event', tf: 'H4', evaluator: 'zone_touch', description: 'Chạm kháng cự', depth: 1, matches: 12 },
  { alias: 'vol.spike', kind: 'condition', tf: 'H1', evaluator: 'volume_spike', description: 'Khối lượng', depth: 1, matches: 3, truePct: 9 },
];
const result: PreviewResult = { matches: 5, scannedBars: 1100, durationMs: 90, strongestFilter: 'vol.spike', points: { entry: [1_000_000] }, pivots: [], branches };

function configure() {
  TestBed.resetTestingModule();
  const rules = { previewRule: vi.fn().mockReturnValue(of(result)), previewSetup: vi.fn().mockReturnValue(of(result)) };
  TestBed.configureTestingModule({
    imports: [TradeBotModule],
    providers: [
      provideRouter([]),
      { provide: PRICE_CHART_ADAPTER_FACTORY, useValue: () => adapter },
      { provide: RulesApiService, useValue: rules },
      { provide: TradeChartsApiService, useValue: { getCandles: () => of([]) } },
      { provide: InstrumentsApiService, useValue: { searchInstruments: () => of({ items: [{ symbol: 'BTCUSDT' }], page: 0, size: 100, totalElements: 1, totalPages: 1, counts: null }) } },
    ],
  });
  return rules;
}

describe('tb-rule-branch-list', () => {
  it('role=tree, thụt lề theo depth, số lần khớp; điều kiện kéo dài hiện %; tắt nhánh rej.touch phát toggle', () => {
    configure();
    const f = TestBed.createComponent(RuleBranchListComponent);
    const toggled: string[] = [];
    f.componentRef.setInput('branches', branches);
    f.componentRef.setInput('visible', new Set(['entry', 'rej.touch', 'vol.spike']));
    f.componentRef.setInput('strongest', 'vol.spike');
    f.componentInstance.toggle.subscribe((a) => toggled.push(a));
    f.detectChanges();
    const el = f.nativeElement as HTMLElement;
    expect(el.querySelector('[role=tree]')).not.toBeNull();
    const items = [...el.querySelectorAll('[role=treeitem]')] as HTMLElement[];
    expect(items.map((i) => i.getAttribute('aria-level'))).toEqual(['1', '2', '2']);
    expect(items[1].style.marginLeft).toBe('16px');
    expect(items[1].querySelector('.count')?.textContent).toBe('12');
    expect(items[2].querySelector('.count')?.textContent).toBe('9%');
    expect(el.querySelector('.hint')?.textContent).toContain('vol.spike');
    const sw = el.querySelector('button[aria-label="Bật rej.touch"]') as HTMLButtonElement;
    sw.click();
    expect(toggled).toEqual(['rej.touch']);
  });
});

describe('chế độ tiếng Anh không lẫn chữ tiếng Việt', () => {
  afterEach(() => TestBed.inject(I18nService).setLanguage('vi'));

  it('công tắc nhánh và danh sách khoảng tháng theo ngôn ngữ đang chọn', () => {
    configure();
    TestBed.inject(I18nService).setLanguage('en');
    const bl = TestBed.createComponent(RuleBranchListComponent);
    bl.componentRef.setInput('branches', branches);
    bl.componentRef.setInput('visible', new Set(['entry', 'rej.touch', 'vol.spike']));
    bl.detectChanges();
    expect((bl.nativeElement as HTMLElement).querySelector('button[aria-label="Show rej.touch"]')).not.toBeNull();
    const pp = TestBed.createComponent(RulePreviewPanelComponent);
    pp.componentRef.setInput('specText', '{}');
    pp.detectChanges();
    const labels = ((pp.componentInstance as unknown as { monthOptions(): { label: string }[] }).monthOptions()).map((o) => o.label);
    expect(labels).toEqual(['1 month', '3 months', '6 months', '12 months']);
  });
});

describe('tb-rule-preview-panel', () => {
  it('văn bản lỗi cú pháp → không gọi API, báo đúng dòng; sửa lại hợp lệ thì chạy', () => {
    const rules = configure();
    const f = TestBed.createComponent(RulePreviewPanelComponent);
    f.componentRef.setInput('specText', '{\n  "a": ,\n}');
    f.detectChanges();
    f.componentInstance.run();
    f.detectChanges();
    expect(rules.previewRule).not.toHaveBeenCalled();
    expect((f.nativeElement as HTMLElement).querySelector('.err')?.textContent).toContain('dòng 2');
    f.componentRef.setInput('specText', '{"a":1}');
    f.detectChanges();
    f.componentInstance.run();
    f.detectChanges();
    expect(rules.previewRule).toHaveBeenCalledTimes(1);
    expect((f.nativeElement as HTMLElement).querySelectorAll('[role=treeitem]')).toHaveLength(3);
  });

  it('có kết quả rồi sửa văn bản → hiện nhãn "Đã cũ"', () => {
    configure();
    const f = TestBed.createComponent(RulePreviewPanelComponent);
    f.componentRef.setInput('specText', '{"a":1}');
    f.detectChanges();
    f.componentInstance.run();
    f.detectChanges();
    expect((f.nativeElement as HTMLElement).querySelector('.tag')).toBeNull();
    f.componentRef.setInput('specText', '{"a":2}');
    f.detectChanges();
    expect((f.nativeElement as HTMLElement).querySelector('.tag')?.textContent).toContain('Đã cũ');
  });
});
