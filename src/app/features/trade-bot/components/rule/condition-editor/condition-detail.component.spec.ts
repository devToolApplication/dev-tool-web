import { describe, expect, it } from 'vitest';
import type { CatalogEntry } from '../../../models/rule/rule.model';
import { atomicNode, groupNode, refNode, sequenceNode } from '../../../models/setup/condition-tree';
import { render } from '../../../testing/render';
import { ConditionDetailComponent } from './condition-detail.component';

const catalog: CatalogEntry[] = [{ evaluator: 'RSI_THRESHOLD', concept: 'MOMENTUM', description: '', conditionals: [], facts: [], params: [{ name: 'period', kind: 'integer', min: 2, max: 100, default: 14, step: null, values: [], required: false, defaultValue: 14 }] }];
const make = (node: unknown, extra: Record<string, unknown> = {}) => render(ConditionDetailComponent, { node, catalog, issues: [], refOptions: [], ...extra });

describe('ConditionDetailComponent', () => {
  it('không chọn nút thì hiện gợi ý chọn', () => {
    expect(make(null).el.querySelector('[data-empty]')).not.toBeNull();
  });

  it('ATOMIC hiện form tham số theo catalog', () => {
    const { el } = make(atomicNode('a', 'RSI_THRESHOLD', { period: 14 }));
    expect(el.querySelector('tb-param-form')).not.toBeNull();
  });

  it('ATOMIC sửa tham số phát nodeChange với params mới', () => {
    const { c } = make(atomicNode('a', 'RSI_THRESHOLD', { period: 14 }));
    const seen: object[] = [];
    c.nodeChange.subscribe((p) => seen.push(p));
    c.setParams({ period: 21 });
    c.setAlias('rsi_fast');
    expect(seen).toEqual([{ params: { period: 21 } }, { alias: 'rsi_fast' }]);
  });

  it('GROUP đổi AND/OR', () => {
    const { c } = make(groupNode('g', 'AND', []));
    const seen: object[] = [];
    c.nodeChange.subscribe((p) => seen.push(p));
    c.setOperator('OR');
    expect(seen).toEqual([{ operator: 'OR' }]);
  });

  it('SEQUENCE sửa bước phát stepChange', () => {
    const s = sequenceNode('s', [{ alias: 'p1', withinBars: 3, node: atomicNode('p1', 'RSI_THRESHOLD') }]);
    const { c, el } = make(s);
    expect(el.querySelectorAll('[data-step]')).toHaveLength(1);
    const seen: unknown[] = [];
    c.stepChange.subscribe((e) => seen.push(e));
    c.setStep(0, { withinBars: 7 });
    expect(seen).toEqual([{ index: 0, patch: { withinBars: 7 } }]);
  });

  it('REF liệt kê rule active và phát ref/version khi chọn', () => {
    const { c, el } = make(refNode('r', '', 1), { refOptions: [{ code: 'trend_up', version: 2 }, { code: 'trend_down', version: 1 }] });
    expect(el.querySelector('[data-ref-select]')).not.toBeNull();
    const seen: object[] = [];
    c.nodeChange.subscribe((p) => seen.push(p));
    c.setRef('trend_up');
    expect(seen).toEqual([{ ref: 'trend_up', version: 2 }]);
  });

  it('lỗi theo tham số chuyển xuống form; lỗi của nút hiện ở đầu bảng', () => {
    const { el } = make(atomicNode('a', 'RSI_THRESHOLD', { period: 14 }), { issues: [{ nodeId: 'x', param: 'period', message: 'period quá nhỏ' }, { nodeId: 'x', param: null, message: 'alias trùng' }] });
    expect(el.textContent).toContain('period quá nhỏ');
    expect(el.textContent).toContain('alias trùng');
  });
});
