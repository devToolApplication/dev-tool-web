import { describe, expect, it } from 'vitest';
import type { CatalogEntry } from '../../../models/rule/rule.model';
import { render } from '../../../testing/render';
import { ParamFormComponent } from './param-form.component';

const entry: CatalogEntry = {
  evaluator: 'RSI_THRESHOLD', concept: 'MOMENTUM', description: '', conditionals: [], facts: [],
  params: [
    { name: 'period', kind: 'integer', min: 2, max: 100, default: 14, step: null, values: [], required: true, defaultValue: 14 },
    { name: 'threshold', kind: 'number', min: 0, max: 100, default: null, step: null, values: [], required: false, defaultValue: undefined },
    { name: 'mode', kind: 'enum', min: null, max: null, default: null, step: null, values: ['ABOVE', 'BELOW'], required: false, defaultValue: undefined },
  ],
};

describe('ParamFormComponent', () => {
  it('dựng một ô cho mỗi tham số của entry', () => {
    const { el } = render(ParamFormComponent, { entry, params: {} });
    expect(el.querySelectorAll('tb-param-field')).toHaveLength(3);
  });

  it('sửa một ô phát paramsChange: ô rỗng bị bỏ, giá trị 0 được giữ', () => {
    const { c } = render(ParamFormComponent, { entry, params: { period: 14, threshold: 5 } });
    const seen: unknown[] = [];
    c.paramsChange.subscribe((v) => seen.push(v));
    c.onField('threshold', null);
    c.onField('threshold', 0);
    expect(seen).toEqual([{ period: 14 }, { period: 14, threshold: 0 }]);
  });

  it('lỗi server theo tên tham số được chuyển cho đúng ô', () => {
    const { el } = render(ParamFormComponent, { entry, params: { period: 14 }, issues: { period: 'quá nhỏ' } });
    expect(el.textContent).toContain('quá nhỏ');
  });
});
