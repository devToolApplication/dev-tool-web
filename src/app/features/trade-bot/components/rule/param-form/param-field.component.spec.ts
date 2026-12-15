import { describe, expect, it } from 'vitest';
import { render } from '../../../testing/render';
import { ParamFieldComponent } from './param-field.component';
import type { ParamFieldVm } from './param-form.vm';

const vm = (over: Partial<ParamFieldVm>): ParamFieldVm => ({ name: 'period', kind: 'number', min: 1, max: 100, step: null, options: [], required: false, value: undefined, error: null, ...over });

describe('ParamFieldComponent', () => {
  it('hiện đúng điều khiển theo kind', () => {
    const has = (over: Partial<ParamFieldVm>, tag: string) => render(ParamFieldComponent, { field: vm(over) }).el.querySelector(tag) !== null;
    expect(has({ kind: 'number' }, 'app-input-number')).toBe(true);
    expect(has({ kind: 'integer' }, 'app-input-number')).toBe(true);
    expect(has({ kind: 'enum', options: [{ label: 'A', value: 'A' }] }, 'app-select')).toBe(true);
    expect(has({ kind: 'enumList', options: [{ label: 'A', value: 'A' }] }, 'app-input-multi')).toBe(true);
    expect(has({ kind: 'integerList' }, 'app-input-text')).toBe(true);
  });

  it('phát valueChange khi sửa số, enum và danh sách số', () => {
    const { c } = render(ParamFieldComponent, { field: vm({}) });
    const seen: unknown[] = [];
    c.valueChange.subscribe((v) => seen.push(v));
    c.onValue(14);
    c.onValue(null);
    c.onList('1, 2');
    expect(seen).toEqual([14, null, [1, 2]]);
  });

  it('hiện lỗi cục bộ và lỗi từ server', () => {
    const local = render(ParamFieldComponent, { field: vm({ error: { key: 'tradeBot.setupCreate.param.belowMin', values: { min: 1 } } }) });
    expect(local.el.querySelector('[aria-invalid="true"]')).not.toBeNull();
    const server = render(ParamFieldComponent, { field: vm({}), serverError: 'period phải lớn hơn 1' });
    expect(server.el.textContent).toContain('period phải lớn hơn 1');
  });
});
