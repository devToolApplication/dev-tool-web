import { InstrumentsApiService } from '../../api/instruments-api.service';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, convertToParamMap, provideRouter } from '@angular/router';
import { BreakpointObserver } from '@angular/cdk/layout';
import { BehaviorSubject, of } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { PermissionService } from '@core/auth/permission.service';
import { TRADE_BOT_REALTIME } from '../../../../core/integrations/stomp/realtime-client';
import { CatalogApiService } from '../../api/catalog-api.service';
import { RulesApiService } from '../../api/rules-api.service';
import type { Rule } from '../../models/rule/rule.model';
import { FakeRealtime } from '../../testing/fake-realtime';
import { TradeBotModule } from '../../trade-bot.module';
import { RulesPage } from './rules.page';

const rule = (code: string): Rule => ({ code, name: code, concepts: ['zone'], evaluator: 'zone_touch', version: 1, status: 'ACTIVE', setupCount: 2, spec: { code } });

function setup(opts: { write: boolean; narrow?: boolean; code?: string }) {
  TestBed.resetTestingModule();
  const params$ = new BehaviorSubject(convertToParamMap(opts.code ? { code: opts.code } : {}));
  const api = {
    searchRules: vi.fn().mockReturnValue(of({ items: [rule('A'), rule('B')], page: 0, size: 100, totalElements: 2, totalPages: 1, counts: null })),
    getRule: vi.fn((c: string) => of(rule(c))),
    listRuleVersions: vi.fn().mockReturnValue(of([])),
    validateRule: vi.fn().mockReturnValue(of([])),
  };
  TestBed.configureTestingModule({
    imports: [TradeBotModule],
    providers: [
      provideRouter([]),
      { provide: PermissionService, useValue: { has: () => opts.write } },
      { provide: TRADE_BOT_REALTIME, useValue: new FakeRealtime() },
      { provide: RulesApiService, useValue: api },
      { provide: InstrumentsApiService, useValue: { searchInstruments: () => of({ items: [], page: 0, size: 100, totalElements: 0, totalPages: 0, counts: null }) } },
      { provide: CatalogApiService, useValue: { listRuleTypes: () => of([]) } },
      { provide: BreakpointObserver, useValue: { observe: () => of({ matches: !!opts.narrow, breakpoints: {} }) } },
      { provide: ActivatedRoute, useValue: { paramMap: params$.asObservable(), snapshot: { paramMap: params$.value } } },
    ],
  });
  const router = TestBed.inject(Router);
  const nav = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
  const f = TestBed.createComponent(RulesPage);
  f.detectChanges();
  return { f, nav, api, el: f.nativeElement as HTMLElement };
}

describe('RulesPage', () => {
  it('↓ rồi Enter trong listbox mở rule thứ hai theo URL rules/:code', () => {
    const { f, nav, el } = setup({ write: true });
    const list = el.querySelector('[role=listbox]') as HTMLElement;
    list.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
    f.detectChanges();
    list.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    expect(nav).toHaveBeenCalledWith('/trade-bot/rules/B');
  });

  it('VIEWER/OPERATOR không thấy nút AI soạn từ mô tả; ADMIN thấy', () => {
    expect(setup({ write: false }).el.querySelector('tb-ai-draft')).toBeNull();
    expect(setup({ write: true }).el.querySelector('tb-ai-draft')).not.toBeNull();
  });

  it('dưới 1280: có mã rule thì chỉ hiện chi tiết, không hiện danh sách', () => {
    const { el } = setup({ write: true, narrow: true, code: 'A' });
    expect(el.querySelector('tb-rule-list')).toBeNull();
    expect(el.querySelector('tb-rule-detail')).not.toBeNull();
  });

  it('từ 1280: hiện cả danh sách và chi tiết', () => {
    const { el } = setup({ write: true, code: 'A' });
    expect(el.querySelector('tb-rule-list')).not.toBeNull();
    expect(el.querySelector('tb-rule-detail')).not.toBeNull();
  });

  it('màn menu không breadcrumb; chi tiết vẫn có đường về thư viện rule', () => {
    expect(setup({ write: true }).el.querySelector('app-breadcrumb')).toBeNull();
    const parent = setup({ write: true, code: 'A' }).el.querySelector<HTMLAnchorElement>('app-breadcrumb a');
    expect(parent?.getAttribute('href')).toBe('/trade-bot/rules');
  });
});
