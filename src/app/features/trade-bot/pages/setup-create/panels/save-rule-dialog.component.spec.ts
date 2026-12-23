import { describe, expect, it } from 'vitest';
import { render } from '../../../testing/render';
import { SaveRuleDialogComponent } from './save-rule-dialog.component';

describe('SaveRuleDialogComponent', () => {
  it('chưa nhập đủ code, tên, concept thì không xác nhận được', () => {
    const { c } = render(SaveRuleDialogComponent, { visible: true });
    const seen: unknown[] = [];
    c.confirm.subscribe((v) => seen.push(v));
    c.submit();
    expect(seen).toEqual([]);
  });

  it('nhập đủ thì phát confirm với concepts tách theo dấu phẩy', () => {
    const { c } = render(SaveRuleDialogComponent, { visible: true });
    const seen: unknown[] = [];
    c.confirm.subscribe((v) => seen.push(v));
    c.setCode(' TREND_UP ');
    c.setName('Trend up');
    c.setConcepts('TREND, MOMENTUM,');
    c.submit();
    expect(seen).toEqual([{ code: 'TREND_UP', name: 'Trend up', concepts: ['TREND', 'MOMENTUM'] }]);
  });

  it('đang lưu thì khoá xác nhận; hiện lỗi truyền vào', () => {
    const { c, el } = render(SaveRuleDialogComponent, { visible: true, saving: true, error: 'mã đã có' });
    c.setCode('AB');
    c.setName('b');
    c.setConcepts('c');
    const seen: unknown[] = [];
    c.confirm.subscribe((v) => seen.push(v));
    c.submit();
    expect(seen).toEqual([]);
    expect(document.body.textContent ?? el.textContent).toContain('mã đã có');
  });
});

describe('SaveRuleDialogComponent: định dạng mã rule', () => {
  it('mã chữ thường → báo phải viết HOA và không xác nhận', () => {
    const { f, c } = render(SaveRuleDialogComponent, { visible: true });
    const seen: unknown[] = [];
    c.confirm.subscribe((v) => seen.push(v));
    c.setCode('trend_up');
    c.setName('Trend up');
    c.setConcepts('TREND');
    f.detectChanges();
    c.submit();
    expect(seen).toEqual([]);
    expect(document.body.textContent).toContain('chữ HOA');
  });
});
