import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { Observable, of, throwError } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { PermissionService } from '@core/auth/permission.service';
import { GenreApiService } from '../../api/genre-api.service';
import { NovelTranslateModule } from '../../novel-translate.module';
import { dom } from '../../testing/dom';
import { GenresTabComponent } from './genres-tab.component';

const catalog = [
  { id: 'tien-hiep', name: 'Tiên hiệp' },
  { id: 'do-thi', name: 'Đô thị' },
];

function setup(options: { list?: () => Observable<typeof catalog>; write?: boolean; api?: Record<string, unknown> } = {}) {
  const api = {
    list: vi.fn(options.list ?? (() => of(catalog))),
    ofNovel: vi.fn(() => of(['tien-hiep'])),
    create: vi.fn(() => of(undefined)),
    remove: vi.fn(() => of(undefined)),
    assign: vi.fn(() => of(undefined)),
    ...options.api,
  };
  TestBed.resetTestingModule();
  TestBed.configureTestingModule({
    imports: [NovelTranslateModule],
    providers: [
      { provide: GenreApiService, useValue: api },
      { provide: PermissionService, useValue: { has: () => options.write !== false } },
    ],
  });
  const fixture = TestBed.createComponent(GenresTabComponent);
  fixture.componentRef.setInput('novelId', 'n1');
  const view = dom(fixture);
  view.settle();
  return { api, fixture, ...view };
}

describe('GenresTabComponent', () => {
  it('saves the genres chosen for the novel', () => {
    const { click, api, fixture, settle, buttons } = setup();
    expect(buttons('Lưu thể loại của truyện')[0].disabled).toBe(true);
    fixture.componentInstance['onSelect'](['tien-hiep', 'do-thi']);
    settle();
    click('Lưu thể loại của truyện');
    expect(api.assign).toHaveBeenCalledWith('n1', ['tien-hiep', 'do-thi'], ['tien-hiep']);
  });

  it('adds to the shared list and says when the genre already exists', () => {
    const { click, type, api, text } = setup({
      api: { create: vi.fn(() => throwError(() => new HttpErrorResponse({ error: { errorMessage: 'genre already exists' } }))) },
    });
    type('Tên thể loại mới', 'Tiên hiệp');
    click('Thêm thể loại');
    expect(api.create).toHaveBeenCalledWith('Tiên hiệp');
    expect(text()).toContain('genre already exists');
  });

  it('asks before removing a genre from every novel', () => {
    const { click, api } = setup();
    click('Xoá');
    expect(api.remove).not.toHaveBeenCalled();
    click('Xoá khỏi mọi truyện');
    expect(api.remove).toHaveBeenCalledWith('tien-hiep');
    expect(api.list).toHaveBeenCalledTimes(2);
  });

  it('is read only without NOVEL_TRANSLATE_CONFIG_WRITE', () => {
    const { buttons, text } = setup({ write: false });
    expect(text()).toContain('Tiên hiệp');
    for (const label of ['Lưu thể loại', 'Thêm thể loại', 'Xoá']) expect(buttons(label)).toHaveLength(0);
  });

  it('shows a failed load as an error', () => {
    expect(setup({ list: () => throwError(() => new Error('x')) }).text()).toContain('Không tải được thể loại.');
  });

  it('keeps the unsaved choice when the shared list changes', () => {
    const { type, click, fixture, settle } = setup();
    fixture.componentInstance['onSelect'](['tien-hiep', 'do-thi']);
    settle();
    type('Tên thể loại mới', 'Hệ thống');
    click('Thêm thể loại');
    expect(fixture.componentInstance['selected']()).toEqual(['tien-hiep', 'do-thi']);
  });
});
