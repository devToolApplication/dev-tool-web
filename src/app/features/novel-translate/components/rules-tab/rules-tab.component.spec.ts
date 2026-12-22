import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { PermissionService } from '@core/auth/permission.service';
import { RulesApiService } from '../../api/rules-api.service';
import { NovelTranslateModule } from '../../novel-translate.module';
import { dom } from '../../testing/dom';
import { RulesTabComponent } from './rules-tab.component';

function setup(write = true) {
  const api = {
    list: vi.fn(() => of([{ id: 'r1', text: 'Không dùng chiết xuất', sourceQuote: 'đang chiết xuất' }])),
    create: vi.fn(() => of(undefined)),
    update: vi.fn(() => of(undefined)),
    remove: vi.fn(() => of(undefined)),
  };
  TestBed.resetTestingModule();
  TestBed.configureTestingModule({
    imports: [NovelTranslateModule],
    providers: [
      { provide: RulesApiService, useValue: api },
      { provide: PermissionService, useValue: { has: () => write } },
    ],
  });
  const fixture = TestBed.createComponent(RulesTabComponent);
  fixture.componentRef.setInput('novelId', 'n1');
  const view = dom(fixture);
  view.settle();
  return { api, fixture, ...view };
}

describe('RulesTabComponent', () => {
  it('shows the words the rule was noted on', () => {
    expect(setup().text()).toContain('đang chiết xuất');
  });

  it('adds a rule and reloads', () => {
    const { click, type, api, text } = setup();
    expect(text()).toContain('Không dùng chiết xuất');
    type('Quy tắc mới', ' Xưng ta ');
    click('Thêm quy tắc');
    expect(api.create).toHaveBeenCalledWith('n1', 'Xưng ta');
    expect(api.list).toHaveBeenCalledTimes(2);
  });

  it('edits a rule', () => {
    const { click, type, api } = setup();
    click('Sửa');
    type('Nội dung quy tắc', 'Đổi');
    click('Lưu');
    expect(api.update).toHaveBeenCalledWith('n1', 'r1', 'Đổi');
  });

  it('asks before deleting', () => {
    const { click, api } = setup();
    click('Xoá');
    expect(api.remove).not.toHaveBeenCalled();
    click('Xoá quy tắc');
    expect(api.remove).toHaveBeenCalledWith('n1', 'r1');
  });

  it('is read only without NOVEL_TRANSLATE_CONFIG_WRITE', () => {
    const { buttons } = setup(false);
    for (const label of ['Thêm quy tắc', 'Sửa', 'Xoá']) expect(buttons(label)).toHaveLength(0);
  });
});
