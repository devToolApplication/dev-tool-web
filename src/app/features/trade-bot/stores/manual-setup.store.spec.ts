import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { Subject, of, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CatalogApiService } from '../api/catalog-api.service';
import { InstrumentsApiService } from '../api/instruments-api.service';
import { RulesApiService } from '../api/rules-api.service';
import { SetupsApiService } from '../api/setups-api.service';
import { atomicNode, groupNode } from '../models/setup/condition-tree';
import { emptyDraft, type SetupDraft } from '../models/setup/setup-draft.model';
import { ManualSetupStore } from './manual-setup.store';

const validDraft = (): SetupDraft => ({ ...emptyDraft(), code: 'S1', instruments: ['EURUSD'], stopLoss: { type: 'ATR', atrMult: 2 }, takeProfit: { type: 'RR', ratio: 2 }, timeExit: { maxBars: 20 }, guards: { minSlAtr: 0.5, maxSlAtr: 3 }, signalExpiryBars: 10, rule: groupNode('root', 'AND', [atomicNode('a', 'RSI_THRESHOLD', { period: 14 }), atomicNode('b', 'PRICE_MA', {})]) });
const http400 = (field: string) => new HttpErrorResponse({ status: 400, error: { errorCode: 'TRADE_BOT_SETUP_VALIDATION_FAILED', data: { errors: [{ field, code: 'X', message: 'sai' }] } } });

describe('ManualSetupStore', () => {
  let setups: { checkSetup: ReturnType<typeof vi.fn>; createSetup: ReturnType<typeof vi.fn>; getVersion?: ReturnType<typeof vi.fn> };
  let catalog: { listRuleTypes: ReturnType<typeof vi.fn>; getExitTypes: ReturnType<typeof vi.fn> };
  let instruments: { listChoices: ReturnType<typeof vi.fn> };
  let rules: { searchRules: ReturnType<typeof vi.fn>; createRuleWithMeta: ReturnType<typeof vi.fn> };
  const make = () => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [ManualSetupStore, { provide: SetupsApiService, useValue: setups }, { provide: CatalogApiService, useValue: catalog }, { provide: InstrumentsApiService, useValue: instruments }, { provide: RulesApiService, useValue: rules }] });
    return TestBed.inject(ManualSetupStore);
  };
  beforeEach(() => {
    instruments = { listChoices: vi.fn().mockReturnValue(of([{ value: 'OANDA:EUR_USD', label: 'EUR_USD' }, { value: 'OANDA:GBP_USD', label: 'GBP_USD' }])) };
    rules = { createRuleWithMeta: vi.fn().mockReturnValue(of({ code: 'R1', version: 1 })), searchRules: vi.fn().mockReturnValue(of({ items: [{ code: 'trend_up', version: 2 }, { code: 'trend_dn', version: 1 }], page: 0, size: 100, totalElements: 2, totalPages: 1, counts: null })) };
    setups = { checkSetup: vi.fn().mockReturnValue(of({ warmupBars: 50, facts: [] })), createSetup: vi.fn().mockReturnValue(of({ version: 1 })) };
    catalog = {
      listRuleTypes: vi.fn().mockReturnValue(of([{ evaluator: 'RSI_THRESHOLD', concept: 'MOMENTUM', description: '', params: [], conditionals: [], facts: [] }])),
      getExitTypes: vi.fn().mockReturnValue(of({ stopLoss: [], takeProfit: [], timeExit: { type: '', params: {} }, guards: {}, entry: 'NEXT_OPEN' })),
    };
  });

  it('loadCatalog tải rule-types và exit-types', () => {
    const s = make();
    s.loadCatalog();
    expect(s.catalog()).toHaveLength(1);
    expect(s.exitTypes()?.entry).toBe('NEXT_OPEN');
    expect(s.error()).toBeNull();
  });

  it('loadCatalog tải thêm instrument và rule active cho ô chọn', () => {
    const s = make();
    s.loadCatalog();
    expect(s.instruments()).toEqual([{ value: 'OANDA:EUR_USD', label: 'EUR_USD' }, { value: 'OANDA:GBP_USD', label: 'GBP_USD' }]);
    expect(s.refRules()).toEqual([{ code: 'trend_up', version: 2 }, { code: 'trend_dn', version: 1 }]);
    expect(rules.searchRules.mock.calls[0][0]).toMatchObject({ status: 'ACTIVE' });
  });

  it('loadCatalog lỗi ghi error và không có dữ liệu giả', () => {
    catalog.listRuleTypes.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 500 })));
    const s = make();
    s.loadCatalog();
    expect(s.error()).not.toBeNull();
    expect(s.catalog()).toEqual([]);
    expect(s.exitTypes()).toBeNull();
  });

  it('check thành công xoá issues và lưu kết quả warmup', () => {
    const s = make();
    s.replaceDraft(validDraft());
    s.check();
    expect(s.issues()).toEqual([]);
    expect(s.checkResult()?.warmupBars).toBe(50);
  });

  it('check lỗi 400 map vào đúng nodeId qua resolveIssueTarget', () => {
    const s = make();
    const d = validDraft();
    s.replaceDraft(d);
    setups.checkSetup.mockReturnValue(throwError(() => http400('rule.rule.children[1].rule.params.mode')));
    s.check();
    expect(s.issues()).toEqual([{ field: 'rule.rule.children[1].rule.params.mode', nodeId: d.rule!.children![1].id, param: 'mode', message: 'sai' }]);
    expect(s.error()).toBeNull();
  });

  it('check lỗi đường dẫn lạ vào issues với nodeId null', () => {
    const s = make();
    s.replaceDraft(validDraft());
    setups.checkSetup.mockReturnValue(throwError(() => http400('entry.type')));
    s.check();
    expect(s.issues()).toEqual([{ field: 'entry.type', nodeId: null, param: null, message: 'sai' }]);
  });

  it('check lỗi mạng ghi error, không ghi issues', () => {
    const s = make();
    s.replaceDraft(validDraft());
    setups.checkSetup.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 0 })));
    s.check();
    expect(s.issues()).toEqual([]);
    expect(s.error()).not.toBeNull();
    expect(s.isChecking()).toBe(false);
  });

  it('check khi còn lỗi cục bộ không gọi API', () => {
    const s = make();
    s.check();
    expect(setups.checkSetup).not.toHaveBeenCalled();
  });

  it('save khi còn lỗi cục bộ không gọi API', () => {
    const s = make();
    s.save();
    expect(setups.createSetup).not.toHaveBeenCalled();
    expect(s.canSave()).toBe(false);
  });

  it('save hai lần liên tiếp chỉ một POST', () => {
    const pending = new Subject<unknown>();
    setups.createSetup.mockReturnValue(pending);
    const s = make();
    s.replaceDraft(validDraft());
    s.save();
    s.save();
    expect(setups.createSetup).toHaveBeenCalledTimes(1);
    expect(s.isSaving()).toBe(true);
    pending.next({ version: 1 });
    pending.complete();
    expect(s.isSaving()).toBe(false);
  });

  it('save gửi body không có id và phát savedCode', () => {
    const s = make();
    s.replaceDraft(validDraft());
    s.save();
    expect(JSON.stringify(setups.createSetup.mock.calls[0][0])).not.toContain('"id"');
    expect(s.savedCode()).toBe('S1');
  });

  it('save lỗi giữ nguyên draft và hiện lỗi theo nút nếu là 400 validate', () => {
    const s = make();
    const d = validDraft();
    s.replaceDraft(d);
    setups.createSetup.mockReturnValue(throwError(() => http400('rule.rule.children[0].rule.params.period')));
    s.save();
    expect(s.draft()).toBe(d);
    expect(s.savedCode()).toBeNull();
    expect(s.issues()[0].nodeId).toBe(d.rule!.children![0].id);
    expect(s.isSaving()).toBe(false);
  });

  it('patch đổi draft làm issues cũ hết hiệu lực', () => {
    const s = make();
    s.replaceDraft(validDraft());
    setups.checkSetup.mockReturnValue(throwError(() => http400('entry.type')));
    s.check();
    expect(s.issues()).toHaveLength(1);
    s.patch({ side: 'SELL' });
    expect(s.issues()).toEqual([]);
    expect(s.draft().side).toBe('SELL');
  });

  it('updateCondition thay cây bằng kết quả của fn', () => {
    const s = make();
    s.replaceDraft(validDraft());
    s.updateCondition(() => null);
    expect(s.draft().rule).toBeNull();
    expect(s.localIssues().map((i) => i.messageKey)).toContain('tradeBot.setupCreate.issue.noRule');
  });

  it('reset trả nháp rỗng và xoá savedCode, error, issues', () => {
    const s = make();
    s.replaceDraft(validDraft());
    s.save();
    s.reset();
    expect(s.draft()).toEqual(emptyDraft());
    expect(s.savedCode()).toBeNull();
  });

  it('applyJson thay nháp bằng spec đã parse (giữ tham số lạ)', () => {
    const s = make();
    s.applyJson({ code: 'J', side: 'SELL', universe: { instruments: ['EURUSD'] }, rule: { alias: 'a', rule: { kind: 'ATOMIC', evaluator: 'FUTURE', params: { weird: [1] } } } });
    expect(s.draft().code).toBe('J');
    expect(s.draft().rule?.params).toEqual({ weird: [1] });
  });

  it('unknownEvaluators báo evaluator không có trong catalog', () => {
    const s = make();
    s.loadCatalog();
    s.applyJson({ code: 'J', rule: { alias: 'g', rule: { kind: 'GROUP', operator: 'AND', children: [{ alias: 'a', rule: { kind: 'ATOMIC', evaluator: 'RSI_THRESHOLD', params: {} } }, { alias: 'b', rule: { kind: 'ATOMIC', evaluator: 'FUTURE', params: {} } }] } } });
    expect(s.unknownEvaluators()).toEqual(['FUTURE']);
  });

  it('saveConditionAsRule gọi createRule với spec của cây', () => {
    const s = make();
    const d = validDraft();
    s.replaceDraft(d);
    s.saveConditionAsRule({ code: 'R1', name: 'Rule 1', concepts: ['TREND'] });
    expect(rules.createRuleWithMeta).toHaveBeenCalledTimes(1);
    const body = rules.createRuleWithMeta.mock.calls[0][0];
    expect(body).toMatchObject({ code: 'R1', name: 'Rule 1', concepts: ['TREND'] });
    const spec = body.spec;
    expect(spec).toMatchObject({ kind: 'GROUP' });
    expect(spec).not.toHaveProperty('alias');
    expect(JSON.stringify(spec)).not.toContain('"id"');
    expect(s.savedRule()).toEqual({ code: 'R1', version: 1 });
  });

  it('saveConditionAsRule lỗi ghi error và không đổi nháp', () => {
    const s = make();
    const d = validDraft();
    s.replaceDraft(d);
    rules.createRuleWithMeta.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 500 })));
    s.saveConditionAsRule({ code: 'R1', name: 'x', concepts: ['T'] });
    expect(s.error()).not.toBeNull();
    expect(s.draft()).toBe(d);
    expect(s.savedRule()).toBeNull();
  });

  it('saveConditionAsRule không gọi API khi chưa có cây', () => {
    const s = make();
    s.saveConditionAsRule({ code: 'R1', name: 'x', concepts: ['T'] });
    expect(rules.createRuleWithMeta).not.toHaveBeenCalled();
  });

  it('validateJson: hợp lệ → [], 400 → danh sách lỗi, lỗi khác → một lỗi chung', async () => {
    const s = make();
    const first = async (o: import('rxjs').Observable<unknown>) => (await import('rxjs')).firstValueFrom(o);
    expect(await first(s.validateJson({ code: 'x' }))).toEqual([]);
    setups.checkSetup.mockReturnValue(throwError(() => http400('rule.rule.children[0]')));
    expect(await first(s.validateJson({}))).toEqual([{ field: 'rule.rule.children[0]', message: 'sai', code: 'X' }]);
    setups.checkSetup.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 500 })));
    const issues = (await first(s.validateJson({}))) as { message: string }[];
    expect(issues).toHaveLength(1);
    expect(issues[0].message).toBeTruthy();
  });

  describe('loadFrom (nhân bản)', () => {
    it('nạp spec của phiên bản vào nháp và xoá code để người dùng đặt mã mới', () => {
      setups.getVersion = vi.fn().mockReturnValue(of({ code: 'OLD', version: 3, spec: { code: 'OLD', side: 'SELL', triggerTimeframe: 'H4', universe: { instruments: ['EURUSD'] }, rule: { alias: 'root', rule: { kind: 'GROUP', op: 'AND', children: [] } } } }));
      const s = make();
      s.loadFrom('OLD', 3);
      expect(setups.getVersion).toHaveBeenCalledWith('OLD', 3);
      expect(s.draft().code).toBe('');
      expect(s.draft().side).toBe('SELL');
      expect(s.draft().instruments).toEqual(['EURUSD']);
      expect(s.error()).toBeNull();
    });

    it('lỗi API giữ nháp trống và báo lỗi, không giả dữ liệu', () => {
      setups.getVersion = vi.fn().mockReturnValue(throwError(() => new HttpErrorResponse({ status: 404 })));
      const s = make();
      s.loadFrom('OLD', 3);
      expect(s.draft()).toEqual(emptyDraft());
      expect(s.error()).not.toBeNull();
    });
  });
});

describe('ManualSetupStore: lỗi thoát lệnh từ BE', () => {
  it('check() lỗi sl.atrMult → issue gắn vào ô stopLoss.atrMult bằng câu tiếng Việt', () => {
    TestBed.resetTestingModule();
    const error = { error: { data: { errors: [{ field: 'sl.atrMult', code: 'PARAM_OUT_OF_RANGE', message: 'Value is outside the allowed range' }] } } };
    TestBed.configureTestingModule({
      providers: [
        ManualSetupStore,
        { provide: SetupsApiService, useValue: { checkSetup: () => throwError(() => error) } },
        { provide: CatalogApiService, useValue: {} },
        { provide: InstrumentsApiService, useValue: {} },
        { provide: RulesApiService, useValue: {} },
      ],
    });
    const s = TestBed.inject(ManualSetupStore);
    vi.spyOn(s, 'localIssues').mockReturnValue([]);
    s.check();
    expect(s.issues()).toMatchObject([{ field: 'stopLoss.atrMult', message: 'tradeBot.setupCreate.issue.outOfRange' }]);
  });
});
