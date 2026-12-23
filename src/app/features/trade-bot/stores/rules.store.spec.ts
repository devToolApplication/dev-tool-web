import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CatalogApiService } from '../api/catalog-api.service';
import { RulesApiService } from '../api/rules-api.service';
import type { Rule } from '../models/rule/rule.model';
import { RulesStore } from './rules.store';

const rule = (code: string, over: Partial<Rule> = {}): Rule => ({ code, name: code, concepts: ['zone'], evaluator: 'zone_touch', version: 2, status: 'ACTIVE', setupCount: 1, spec: { code }, ...over });
const page = (items: Rule[]) => of({ items, page: 0, size: 100, totalElements: items.length, totalPages: 1, counts: null });

describe('RulesStore', () => {
  let api: Record<string, ReturnType<typeof vi.fn>>;
  let catalog: { listRuleTypes: ReturnType<typeof vi.fn> };
  const make = () => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [RulesStore, { provide: RulesApiService, useValue: api }, { provide: CatalogApiService, useValue: catalog }] });
    return TestBed.inject(RulesStore);
  };
  beforeEach(() => {
    api = {
      searchRules: vi.fn().mockReturnValue(page([rule('A'), rule('B'), rule('C')])),
      getRule: vi.fn((c: string) => of(rule(c))),
      listRuleVersions: vi.fn().mockReturnValue(of([{ version: 2, status: 'ACTIVE', createdAt: '', createdBy: 'x' }])),
      createRuleWithMeta: vi.fn().mockReturnValue(of({})),
      activateRule: vi.fn().mockReturnValue(of({})),
      validateRule: vi.fn().mockReturnValue(of([])),
    };
    catalog = { listRuleTypes: vi.fn().mockReturnValue(of([{ evaluator: 'zone_touch', concept: 'zone', description: '', params: [], facts: [] }])) };
  });

  it('↓ ↓ ↑ di chuyển focus và kẹp biên; Enter dùng activeCode', () => {
    const s = make();
    s.load();
    s.step(1);
    s.step(1);
    s.step(1);
    expect(s.activeIndex()).toBe(2);
    s.step(-1);
    expect(s.activeCode()).toBe('B');
    s.step(-5);
    expect(s.activeIndex()).toBe(0);
  });

  it('chọn rule theo URL → tải chi tiết, các phiên bản và đồng bộ focus', () => {
    const s = make();
    s.load();
    s.select('C');
    expect(s.detail()?.code).toBe('C');
    expect(s.versions()).toHaveLength(1);
    expect(s.activeIndex()).toBe(2);
    s.select(null);
    expect(s.detail()).toBeNull();
  });

  it('lỗi tải chi tiết → detailError; lỗi tải danh sách → error', () => {
    const s = make();
    api['getRule'].mockReturnValue(throwError(() => new Error('x')));
    s.select('A');
    expect(s.detailError()).toBeTruthy();
    api['searchRules'].mockReturnValue(throwError(() => new Error('y')));
    s.load();
    expect(s.error()).toBeTruthy();
    expect(s.rules()).toEqual([]);
  });

  it('lọc theo từ khoá và trạng thái gửi đúng tiêu chí', () => {
    const s = make();
    s.setQuery('zone');
    s.setStatus('DRAFT');
    expect(api['searchRules']).toHaveBeenLastCalledWith({ q: 'zone', status: 'DRAFT', size: 100 });
  });

  it('catalog chỉ tải một lần khi chuyển sang Catalog', () => {
    const s = make();
    s.setView('catalog');
    s.setView('rule');
    s.setView('catalog');
    expect(catalog.listRuleTypes).toHaveBeenCalledTimes(1);
    expect(s.catalog()).toHaveLength(1);
  });

  it('lưu nháp và kích hoạt: tải lại danh sách; lỗi hiện actionError', () => {
    const s = make();
    s.load();
    s.select('A');
    s.saveDraft({ alias: 'x' });
    expect(api['createRuleWithMeta']).toHaveBeenCalledWith({ code: 'A', name: 'A', concepts: ['zone'], spec: { alias: 'x' } });
    s.activate('A', 2);
    expect(api['activateRule']).toHaveBeenCalledWith('A', 2);
    api['activateRule'].mockReturnValue(throwError(() => new Error('z')));
    s.activate('A', 3);
    expect(s.actionError()).toBeTruthy();
    expect(s.isSaving()).toBe(false);
  });

  it('chọn rule chưa có trong danh sách đã tải (bản nháp AI) → tải lại danh sách', () => {
    const s = make();
    s.load();
    api['searchRules'].mockClear();
    s.select('NEW_ONE');
    expect(api['searchRules']).toHaveBeenCalledTimes(1);
    api['searchRules'].mockClear();
    s.select('A');
    expect(api['searchRules']).not.toHaveBeenCalled();
  });
});
