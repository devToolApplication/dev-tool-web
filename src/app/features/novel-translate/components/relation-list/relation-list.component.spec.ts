import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { PermissionService } from '@core/auth/permission.service';
import { RelationApiService } from '../../api/relation-api.service';
import { NovelTranslateModule } from '../../novel-translate.module';
import { dom } from '../../testing/dom';
import { RelationListComponent } from './relation-list.component';

const row = {
  id: 'r1', characterA: '苏摩', characterB: '陈', characterAName: 'Tô Ma', characterBName: 'Trần',
  type: 'đồng minh', note: 'đổi vật tư', fromChapter: 3, by: 'AI' as const,
};

function setup(write = true) {
  const api = {
    list: vi.fn(() => of([row])),
    create: vi.fn(() => of(undefined)),
    update: vi.fn(() => of(undefined)),
    remove: vi.fn(() => of(undefined)),
  };
  TestBed.resetTestingModule();
  TestBed.configureTestingModule({
    imports: [NovelTranslateModule],
    providers: [
      { provide: RelationApiService, useValue: api },
      { provide: PermissionService, useValue: { has: () => write } },
    ],
  });
  const fixture = TestBed.createComponent(RelationListComponent);
  fixture.componentRef.setInput('novelId', 'n1');
  const view = dom(fixture);
  view.settle();
  return { api, ...view };
}

describe('RelationListComponent', () => {
  it('lists who is what to whom', () => {
    const shown = setup().text().replace(/\s+/g, ' ');
    for (const part of ['Tô Ma – Trần', 'đồng minh · đổi vật tư', 'Từ chương 3']) expect(shown).toContain(part);
  });

  it('adds a row', () => {
    const { click, type, api } = setup();
    click('Thêm quan hệ');
    type('Nhân vật thứ nhất (tên gốc)', ' 苏摩 ');
    type('Nhân vật thứ hai (tên gốc)', '李');
    click('Lưu');
    expect(api.create).toHaveBeenCalledWith('n1', { characterA: '苏摩', characterB: '李', type: 'khác', note: '', fromChapter: 1 });
  });

  it('asks before deleting', () => {
    const { click, api } = setup();
    click('Xoá');
    expect(api.remove).not.toHaveBeenCalled();
    click('Xoá quan hệ');
    expect(api.remove).toHaveBeenCalledWith('n1', 'r1');
  });

  it('is read only without NOVEL_TRANSLATE_CONFIG_WRITE', () => {
    const { buttons } = setup(false);
    for (const label of ['Thêm quan hệ', 'Sửa', 'Xoá']) expect(buttons(label)).toHaveLength(0);
  });
});
