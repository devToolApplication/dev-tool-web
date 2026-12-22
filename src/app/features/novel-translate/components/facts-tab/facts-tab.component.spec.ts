import { TestBed } from '@angular/core/testing';
import { Observable, Subject, of, throwError } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { PermissionService } from '@core/auth/permission.service';
import { MemoryApiService, type FactPage } from '../../api/memory-api.service';
import { NovelTranslateModule } from '../../novel-translate.module';
import { dom } from '../../testing/dom';
import { FactsTabComponent } from './facts-tab.component';

const fact = { id: 'f1', field: 'chức vụ', value: 'trưởng lão' as unknown, chapter: 3, evidenceRef: 's7', status: 'CONFIRMED', humanEdited: true };
const page: FactPage = {
  entities: [{ entityId: 'lam-phong', facts: [fact, { ...fact, id: 'f2', field: 'vóc dáng', value: { cao: 180 }, humanEdited: false }] }],
  totalElements: 45,
};

function setup(options: { list?: () => Observable<FactPage>; write?: boolean; api?: Record<string, unknown> } = {}) {
  const api = {
    list: vi.fn(options.list ?? (() => of(page))),
    update: vi.fn(() => of(undefined)),
    remove: vi.fn(() => of(undefined)),
    ...options.api,
  };
  TestBed.resetTestingModule();
  TestBed.configureTestingModule({
    imports: [NovelTranslateModule],
    providers: [
      { provide: MemoryApiService, useValue: api },
      { provide: PermissionService, useValue: { has: () => options.write !== false } },
    ],
  });
  const fixture = TestBed.createComponent(FactsTabComponent);
  fixture.componentRef.setInput('novelId', 'n1');
  const view = dom(fixture);
  view.settle();
  return { api, fixture, ...view };
}

describe('FactsTabComponent', () => {
  it('shows each entity with its facts, chapter, source and any kind of value', () => {
    const { text, api } = setup();
    expect(api.list).toHaveBeenCalledWith('n1', 0, 20, '');
    for (const part of ['lam-phong', 'chức vụ', 'trưởng lão', 'Chương 3', 's7', '{"cao":180}', 'Đã sửa tay']) {
      expect(text()).toContain(part);
    }
  });

  it('searches from the first page and pages through entities', () => {
    const { type, click, api, fixture, settle } = setup();
    fixture.componentInstance['onPage']({ first: 20, rows: 20, page: 1, pageCount: 3 });
    settle();
    expect(api.list).toHaveBeenLastCalledWith('n1', 1, 20, '');
    type('Tìm trong ghi nhớ', ' lâm ');
    click('Tìm');
    expect(api.list).toHaveBeenLastCalledWith('n1', 0, 20, 'lâm');
  });

  it('corrects a value and deletes a fact after asking', () => {
    const { click, type, api } = setup();
    click('Sửa');
    type('Giá trị', 'chưởng môn');
    click('Lưu');
    expect(api.update).toHaveBeenCalledWith('n1', 'f1', 'chưởng môn');
    click('Xoá');
    expect(api.remove).not.toHaveBeenCalled();
    click('Xoá thông tin');
    expect(api.remove).toHaveBeenCalledWith('n1', 'f1');
    expect(api.list).toHaveBeenCalledTimes(3);
  });

  it('keeps the form open when saving fails', () => {
    const { click, type, text } = setup({ api: { update: vi.fn(() => throwError(() => new Error('x'))) } });
    click('Sửa');
    type('Giá trị', 'mới');
    click('Lưu');
    expect(text()).toContain('Thao tác không thành công.');
    expect(document.body.querySelector('textarea')!.value).toBe('mới');
  });

  it('is read only without NOVEL_TRANSLATE_CONFIG_WRITE', () => {
    const { buttons } = setup({ write: false });
    expect(buttons('Sửa')).toHaveLength(0);
    expect(buttons('Xoá')).toHaveLength(0);
  });

  it('tells an empty memory apart from a failed load', () => {
    expect(setup({ list: () => of({ entities: [], totalElements: 0 }) }).text()).toContain('Chưa có thông tin nào được ghi nhớ.');
    const failed = setup({ list: () => throwError(() => new Error('x')) });
    expect(failed.text()).toContain('Không tải được thông tin đã ghi nhớ.');
    expect(failed.text()).not.toContain('Chưa có thông tin nào được ghi nhớ.');
  });

  it('keeps the list on screen while reloading after a change', () => {
    let calls = 0;
    const { click, type, text } = setup({ list: () => (++calls === 1 ? of(page) : new Subject<FactPage>()) });
    click('Sửa');
    type('Giá trị', 'mới');
    click('Lưu');
    expect(text()).toContain('lam-phong');
  });

  it('shows a long entity a part at a time', () => {
    const many = Array.from({ length: 60 }, (_, i) => ({ ...fact, id: `f${i}`, field: `mục-${i}` }));
    const { text, click } = setup({ list: () => of({ entities: [{ entityId: 'e', facts: many }], totalElements: 1 }) });
    expect(text()).not.toContain('mục-55');
    click('Hiện tất cả');
    expect(text()).toContain('mục-55');
  });
});
