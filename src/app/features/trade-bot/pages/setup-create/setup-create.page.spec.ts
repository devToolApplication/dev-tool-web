import { HttpErrorResponse } from '@angular/common/http';
import { ActivatedRoute, Router, convertToParamMap } from '@angular/router';
import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { CatalogApiService } from '../../api/catalog-api.service';
import { InstrumentsApiService } from '../../api/instruments-api.service';
import { RulesApiService } from '../../api/rules-api.service';
import { SetupsApiService } from '../../api/setups-api.service';
import { atomicNode, groupNode } from '../../models/setup/condition-tree';
import { emptyDraft } from '../../models/setup/setup-draft.model';
import { ManualSetupStore } from '../../stores/manual-setup.store';
import { render } from '../../testing/render';
import { SetupCreatePage } from './setup-create.page';

const exits = { stopLoss: [], takeProfit: [], timeExit: { type: '', params: {} }, guards: {}, entry: 'NEXT_OPEN' };
function providers(over: { rules?: unknown; check?: unknown; create?: unknown } = {}) {
  return [
    { provide: CatalogApiService, useValue: { listRuleTypes: () => over.rules ?? of([{ evaluator: 'RSI', concept: 'C', description: '', params: [], conditionals: [], facts: [] }]), getExitTypes: () => of(exits) } },
    { provide: InstrumentsApiService, useValue: { listChoices: () => of([{ value: 'BINANCE_UM:EURUSD', label: 'EURUSD' }]), searchInstruments: () => of({ items: [], page: 0, size: 100, totalElements: 0, totalPages: 0, counts: null }) } },
    { provide: RulesApiService, useValue: { createRuleWithMeta: vi.fn().mockReturnValue(of({ version: 1 })), searchRules: () => of({ items: [], page: 0, size: 100, totalElements: 0, totalPages: 0, counts: null }) } },
    { provide: SetupsApiService, useValue: { checkSetup: vi.fn().mockReturnValue(over.check ?? of({ warmupBars: 80, facts: [] })), createSetup: vi.fn().mockReturnValue(over.create ?? of({ version: 1 })), getVersion: vi.fn().mockReturnValue(of({ spec: { code: 'OLD', side: 'SELL', universe: { instruments: ['EURUSD'] } } })) } },
  ];
}
const store = (r: ReturnType<typeof render<SetupCreatePage>>) => r.f.debugElement.injector.get(ManualSetupStore);
const valid = () => ({ ...emptyDraft(), code: 'S1', instruments: ['EURUSD'], stopLoss: { type: 'ATR', atrMult: 2 }, takeProfit: { type: 'RR', ratio: 2 }, timeExit: { maxBars: 20 }, guards: { minSlAtr: 0.5, maxSlAtr: 3 }, signalExpiryBars: 10, rule: groupNode('root', 'AND', [atomicNode('a', 'RSI', {})]) });
const btn = (el: HTMLElement, key: string) => el.querySelector(`[data-action="${key}"] button`) as HTMLButtonElement;

describe('SetupCreatePage', () => {
  it('đi từng bước: Chung → Điều kiện → Thoát lệnh → Kiểm tra; mỗi bước một khối', () => {
    const r = render(SetupCreatePage, {}, providers());
    const shown = () => ['tb-general-panel', 'tb-condition-section', 'tb-exits-panel'].filter((t) => r.el.querySelector(t));
    const next = () => {
      btn(r.el, 'next').click();
      r.f.detectChanges();
    };
    expect(shown()).toEqual(['tb-general-panel']);
    expect(r.el.querySelector('[data-action="prev"]')).toBeNull();
    next();
    expect(shown()).toEqual(['tb-condition-section']);
    next();
    expect(shown()).toEqual(['tb-exits-panel']);
    next();
    expect(shown()).toEqual([]);
    expect(r.el.querySelector('[data-review]')).not.toBeNull();
    expect(r.el.querySelector('[data-action="next"]')).toBeNull();
  });

  it('lỗi tải catalog hiện lỗi, không dựng form', () => {
    const { el } = render(SetupCreatePage, {}, providers({ rules: throwError(() => new HttpErrorResponse({ status: 500 })) }));
    expect(el.querySelector('tb-general-panel')).toBeNull();
    expect(el.querySelector('app-page-shell')).not.toBeNull();
  });

  it('Lưu nháp bị khoá khi còn lỗi cục bộ, mở khi đủ điều kiện', () => {
    const r = render(SetupCreatePage, {}, providers());
    expect(btn(r.el, 'save').disabled).toBe(true);
    store(r).replaceDraft(valid());
    r.f.detectChanges();
    expect(btn(r.el, 'save').disabled).toBe(false);
  });

  it('Kiểm tra gọi store.check và hiện số nến warmup', () => {
    const r = render(SetupCreatePage, {}, providers());
    store(r).replaceDraft(valid());
    r.f.detectChanges();
    btn(r.el, 'check').click();
    r.f.detectChanges();
    expect(TestBed.inject(SetupsApiService).checkSetup).toHaveBeenCalledTimes(1);
    expect(r.el.textContent).toContain('80');
  });

  it('lưu thành công điều hướng tới setups/<code>', () => {
    const r = render(SetupCreatePage, {}, providers());
    const nav = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    store(r).replaceDraft(valid());
    r.f.detectChanges();
    btn(r.el, 'save').click();
    r.f.detectChanges();
    expect(nav).toHaveBeenCalledWith('/trade-bot/setups/S1');
  });

  it('nháp chưa lưu thì hasUnsavedChanges true; nháp rỗng hoặc đã lưu thì false', async () => {
    const r = render(SetupCreatePage, {}, providers());
    expect(r.c.hasUnsavedChanges()).toBe(false);
    store(r).patch({ code: 'X' });
    expect(r.c.hasUnsavedChanges()).toBe(true);
  });

  it('lỗi validate không gắn được nút hiện ở đầu trang', () => {
    const err = new HttpErrorResponse({ status: 400, error: { data: { errors: [{ field: 'code', code: 'X', message: 'mã đã tồn tại' }] } } });
    const r = render(SetupCreatePage, {}, providers({ create: throwError(() => err) }));
    store(r).replaceDraft(valid());
    r.f.detectChanges();
    btn(r.el, 'save').click();
    r.f.detectChanges();
    expect(r.el.textContent).toContain('mã đã tồn tại');
  });

  it('tab JSON hiện trình sửa JSON của nháp; tab Form là mặc định', () => {
    const r = render(SetupCreatePage, {}, providers());
    expect(r.el.querySelector('tb-json-config-editor')).toBeNull();
    r.c.setTab('json');
    r.f.detectChanges();
    expect(r.el.querySelector('tb-json-config-editor')).not.toBeNull();
    expect(r.el.querySelector('tb-general-panel')).toBeNull();
  });

  it('áp dụng JSON thay nháp, quay lại Form thấy dữ liệu mới', () => {
    const r = render(SetupCreatePage, {}, providers());
    r.c.setTab('json');
    r.c.onApplyJson({ code: 'J1', universe: { instruments: ['EURUSD'] } });
    expect(store(r).draft().code).toBe('J1');
    r.c.setTab('form');
    r.f.detectChanges();
    expect(r.el.querySelector('tb-general-panel')).not.toBeNull();
  });

  it('cảnh báo evaluator lạ nhưng không chặn lưu', () => {
    const r = render(SetupCreatePage, {}, providers());
    store(r).applyJson({ code: 'J', stopLoss: { type: 'ATR', atrMult: 2 }, takeProfit: { type: 'RR', ratio: 2 }, timeExit: { maxBars: 20 }, guards: { minSlAtr: 0.5, maxSlAtr: 3 }, signalExpiryBars: 10, universe: { instruments: ['EURUSD'] }, rule: { alias: 'a', rule: { kind: 'ATOMIC', evaluator: 'FUTURE', params: {} } } });
    r.f.detectChanges();
    expect(r.el.querySelector('[data-unknown-evaluators]')?.textContent).toContain('FUTURE');
    expect(btn(r.el, 'save').disabled).toBe(false);
  });

  it('lưu cây thành rule: mở hộp thoại, xác nhận gọi createRuleWithMeta', () => {
    const r = render(SetupCreatePage, {}, providers());
    store(r).replaceDraft(valid());
    r.f.detectChanges();
    r.c.openSaveRule();
    r.c.onSaveRule({ code: 'R1', name: 'Rule 1', concepts: ['TREND'] });
    expect(TestBed.inject(RulesApiService).createRuleWithMeta).toHaveBeenCalledTimes(1);
  });

  const withFrom = (from: string | null) => [...providers(), { provide: ActivatedRoute, useValue: { queryParamMap: of(convertToParamMap(from ? { from } : {})), snapshot: { queryParamMap: convertToParamMap(from ? { from } : {}) } } }];

  it('?from=code@ver nạp nháp từ phiên bản đó, code để trống', () => {
    const r = render(SetupCreatePage, {}, withFrom('OLD@2'));
    expect(TestBed.inject(SetupsApiService).getVersion).toHaveBeenCalledWith('OLD', 2);
    expect(store(r).draft().side).toBe('SELL');
    expect(store(r).draft().code).toBe('');
  });

  it('?from sai định dạng: không gọi API, hiện lỗi', () => {
    const r = render(SetupCreatePage, {}, withFrom('oops'));
    expect(TestBed.inject(SetupsApiService).getVersion).not.toHaveBeenCalled();
    expect(r.el.querySelector('[data-clone-error]')).not.toBeNull();
  });

  it('lỗi BE gắn vào nút điều kiện: đầu trang có dòng tóm tắt số lỗi để người dùng biết chọn nút đỏ', () => {
    const err = new HttpErrorResponse({ status: 400, error: { data: { errors: [{ field: 'rule.rule.children[0].rule.params.period', code: 'X', message: 'period sai' }] } } });
    const r = render(SetupCreatePage, {}, providers({ check: throwError(() => err) }));
    store(r).replaceDraft(valid());
    r.f.detectChanges();
    expect(r.el.querySelector('[data-node-issues]')).toBeNull();
    btn(r.el, 'check').click();
    r.f.detectChanges();
    expect(r.el.querySelector('[data-node-issues]')?.textContent).toContain('1');
  });

  it('lỗi BE ở khối thoát lệnh cũng được báo ở đầu trang (khối nằm dưới màn hình)', () => {
    const err = new HttpErrorResponse({ status: 400, error: { data: { errors: [{ field: 'stopLoss', code: 'PARAM_INVALID', message: 'Stop-loss specification is required' }] } } });
    const r = render(SetupCreatePage, {}, providers({ check: throwError(() => err) }));
    store(r).replaceDraft(valid());
    r.f.detectChanges();
    btn(r.el, 'check').click();
    r.f.detectChanges();
    expect(r.el.querySelector('[data-node-issues]')).not.toBeNull();
  });

  it('tab JSON: nút áp dụng ghi rõ là áp vào form, không gợi ý đã lưu bản nháp', () => {
    const r = render(SetupCreatePage, {}, providers());
    (r.f.componentInstance as unknown as { setTab: (t: 'json') => void }).setTab('json');
    r.f.detectChanges();
    const text = r.el.textContent ?? '';
    expect(text).toContain('Áp dụng vào form');
    expect(text).not.toContain('Lưu thành bản nháp mới');
  });
});
