import { describe, expect, it } from 'vitest';
import { atomicNode, groupNode } from '../../../models/setup/condition-tree';
import type { CatalogEntry } from '../../../models/rule/rule.model';
import { render } from '../../../testing/render';
import { ConditionSectionComponent } from './condition-section.component';

const catalog: CatalogEntry[] = [{ evaluator: 'RSI', concept: 'C', description: '', conditionals: [], facts: [], params: [{ name: 'period', kind: 'integer', min: 2, max: 100, default: 14, step: null, values: [], required: false, defaultValue: 14 }] }];
const root = () => groupNode('root', 'AND', [atomicNode('a', 'RSI', { period: 14 })]);
const make = (extra: Record<string, unknown> = {}) => render(ConditionSectionComponent, { root: root(), catalog, issues: [], refOptions: [], wide: false, ...extra });

describe('ConditionSectionComponent', () => {
  it('màn hẹp mặc định chế độ danh sách, màn rộng mặc định sơ đồ', () => {
    expect(make({ wide: false }).c.mode()).toBe('list');
    expect(make({ wide: true }).c.mode()).toBe('diagram');
  });

  it('người dùng đổi chế độ thì ghi đè mặc định theo viewport', () => {
    const { c } = make({ wide: false });
    c.setMode('diagram');
    expect(c.mode()).toBe('diagram');
  });

  it('chế độ danh sách dựng tb-condition-list, sơ đồ dựng app-condition-diagram', () => {
    const list = make({ wide: false });
    expect(list.el.querySelector('tb-condition-list')).not.toBeNull();
    expect(list.el.querySelector('app-condition-diagram')).toBeNull();
    const diag = make({ wide: true });
    expect(diag.el.querySelector('app-condition-diagram')).not.toBeNull();
    expect(diag.el.querySelector('tb-condition-detail')).not.toBeNull();
  });

  it('sửa tham số ở bảng sửa phát rootChange với cây mới, không đổi cây cũ', () => {
    const r = root();
    const { c } = render(ConditionSectionComponent, { root: r, catalog, issues: [], refOptions: [], wide: false });
    const seen: unknown[] = [];
    c.rootChange.subscribe((x) => seen.push(x));
    c.onSelect(r.children![0].id);
    c.onNodeChange({ params: { period: 21 } });
    expect((seen[0] as typeof r).children![0].params).toEqual({ period: 21 });
    expect(r.children![0].params).toEqual({ period: 14 });
  });

  it('sửa bước chuỗi phát rootChange', () => {
    const seq = { ...groupNode('s', 'AND', []), kind: 'SEQUENCE' as const, steps: [{ alias: 'p1', withinBars: 3, node: atomicNode('p1', 'RSI') }] };
    const { c } = render(ConditionSectionComponent, { root: seq, catalog, issues: [], refOptions: [], wide: false });
    const seen: { steps?: { withinBars: number }[] }[] = [];
    c.rootChange.subscribe((x) => seen.push(x as never));
    c.onSelect(seq.id);
    c.onStepChange({ index: 0, patch: { withinBars: 9 } });
    expect(seen[0].steps![0].withinBars).toBe(9);
  });
});
