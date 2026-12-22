import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { Observable, of, throwError } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { PermissionService } from '@core/auth/permission.service';
import { GlossaryApiService } from '../../api/glossary-api.service';
import type { GlossaryEntryRow } from '../../models/glossary-entry.model';
import { NovelTranslateModule } from '../../novel-translate.module';
import { dom } from '../../testing/dom';
import { GlossaryTabComponent } from './glossary-tab.component';

const row = (n: number, extra: Partial<GlossaryEntryRow> = {}): GlossaryEntryRow => ({
  id: `g${n}`,
  original: `词${n}`,
  translated: `Từ ${n}`,
  aliases: [],
  type: 'term',
  status: 'PROPOSED',
  ...extra,
});

function setup(options: { list?: () => Observable<GlossaryEntryRow[]>; write?: boolean; api?: Record<string, unknown> } = {}) {
  const api = {
    list: vi.fn(options.list ?? (() => of([row(1, { aliases: ['别名'] })]))),
    create: vi.fn(() => of(row(9))),
    update: vi.fn(() => of(row(1))),
    remove: vi.fn(() => of(undefined)),
    approve: vi.fn(() => of(row(1, { status: 'APPROVED' }))),
    ...options.api,
  };
  TestBed.resetTestingModule();
  TestBed.configureTestingModule({
    imports: [NovelTranslateModule],
    providers: [
      { provide: GlossaryApiService, useValue: api },
      { provide: PermissionService, useValue: { has: () => options.write !== false } },
    ],
  });
  const fixture = TestBed.createComponent(GlossaryTabComponent);
  fixture.componentRef.setInput('novelId', 'n1');
  const page = dom(fixture);
  page.settle();
  return { api, fixture, ...page };
}

describe('GlossaryTabComponent', () => {
  it('lists terms with their aliases', () => {
    const { text, api } = setup();
    expect(api.list).toHaveBeenCalledWith('n1');
    expect(text()).toContain('Từ 1');
    expect(text()).toContain('别名');
  });

  it('shows the kind of each term', () => {
    expect(setup({ list: () => of([row(1, { type: 'person' })]) }).text()).toContain('Nhân vật');
  });

  it('pages the list and searches every term', () => {
    const { text, type, fixture, settle } = setup({ list: () => of(Array.from({ length: 25 }, (_, i) => row(i + 1))) });
    expect(text()).not.toContain('Từ 25');
    fixture.componentInstance['onPage']({ page: 1, size: 20, totalElements: 25 });
    settle();
    expect(text()).toContain('Từ 25');
    type('Tìm thuật ngữ', 'từ 3');
    expect(text()).toContain('Từ 3');
    expect(text()).not.toContain('Từ 25');
  });

  it('adds a term with its aliases', () => {
    const { click, type, api } = setup();
    click('Thêm thuật ngữ');
    type('Từ gốc', '林风');
    type('Bản dịch', 'Lâm Phong');
    type('Bí danh (cách nhau bằng dấu phẩy)', '风儿, 阿风');
    click('Lưu');
    expect(api.create).toHaveBeenCalledWith('n1', { original: '林风', translated: 'Lâm Phong', aliases: ['风儿', '阿风'] });
    expect(api.list).toHaveBeenCalledTimes(2);
  });

  it('edits, approves and deletes a term, asking before the delete', () => {
    const { click, type, api } = setup();
    click('Sửa');
    type('Bản dịch', 'Mới');
    click('Lưu');
    expect(api.update).toHaveBeenCalledWith('n1', 'g1', { translated: 'Mới', aliases: ['别名'] });
    click('Duyệt');
    expect(api.approve).toHaveBeenCalledWith('n1', 'g1');
    click('Xoá');
    expect(api.remove).not.toHaveBeenCalled();
    click('Xoá thuật ngữ');
    expect(api.remove).toHaveBeenCalledWith('n1', 'g1');
  });

  it('keeps what was typed when saving fails and says why', () => {
    const { click, type, text } = setup({
      api: { create: vi.fn(() => throwError(() => new HttpErrorResponse({ error: { errorMessage: 'the glossary already has this term' } }))) },
    });
    click('Thêm thuật ngữ');
    type('Từ gốc', '词1');
    type('Bản dịch', 'x');
    click('Lưu');
    expect(text()).toContain('the glossary already has this term');
    expect(document.body.querySelector<HTMLInputElement>('input[aria-label="Từ gốc"]')!.value).toBe('词1');
  });

  it('is read only without NOVEL_TRANSLATE_CONFIG_WRITE', () => {
    const { buttons } = setup({ write: false });
    for (const label of ['Thêm thuật ngữ', 'Sửa', 'Duyệt', 'Xoá']) expect(buttons(label)).toHaveLength(0);
  });

  it('does not show a failed load as an empty glossary', () => {
    const { text } = setup({ list: () => throwError(() => new Error('x')) });
    expect(text()).toContain('Không tải được bảng thuật ngữ.');
  });
});
