import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { PermissionService } from '@core/auth/permission.service';
import { RelationApiService } from '../../api/relation-api.service';
import { AddressApiService } from '../../api/address-api.service';
import { NovelTranslateModule } from '../../novel-translate.module';
import { dom } from '../../testing/dom';
import { AddressTabComponent } from './address-tab.component';

const row = {
  id: 'a1', speaker: '苏摩', listener: '', speakerName: 'Tô Ma', listenerName: '',
  selfTerm: '', addressTerm: 'hắn', fromChapter: 1, by: 'AI' as const,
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
      { provide: AddressApiService, useValue: api },
      { provide: RelationApiService, useValue: { list: () => of([]) } },
      { provide: PermissionService, useValue: { has: () => write } },
    ],
  });
  const fixture = TestBed.createComponent(AddressTabComponent);
  fixture.componentRef.setInput('novelId', 'n1');
  const view = dom(fixture);
  view.settle();
  return { api, fixture, ...view };
}

describe('AddressTabComponent', () => {
  it('lists who addresses whom, naming the narration', () => {
    const { text } = setup();
    for (const part of ['Tô Ma', 'Lời kể gọi là: hắn', 'AI']) expect(text().replace(/\s+/g, ' ')).toContain(part);
  });

  it('adds a row and reloads', () => {
    const { click, type, api } = setup();
    click('Thêm xưng hô');
    type('Người nói (tên gốc)', ' 苏摩 ');
    type('Gọi người nghe là', 'anh');
    click('Lưu');
    expect(api.create).toHaveBeenCalledWith('n1', { speaker: '苏摩', listener: '', selfTerm: '', addressTerm: 'anh', fromChapter: 1 });
    expect(api.list).toHaveBeenCalledTimes(2);
  });

  it('edits a row', () => {
    const { click, type, api } = setup();
    click('Sửa');
    type('Tự xưng', 'ta');
    click('Lưu');
    expect(api.update).toHaveBeenCalledWith('n1', 'a1', { speaker: '苏摩', listener: '', selfTerm: 'ta', addressTerm: 'hắn', fromChapter: 1 });
  });

  it('asks before deleting', () => {
    const { click, api } = setup();
    click('Xoá');
    expect(api.remove).not.toHaveBeenCalled();
    click('Xoá xưng hô');
    expect(api.remove).toHaveBeenCalledWith('n1', 'a1');
  });

  it('is read only without NOVEL_TRANSLATE_CONFIG_WRITE', () => {
    const { buttons } = setup(false);
    for (const label of ['Thêm xưng hô', 'Sửa', 'Xoá']) expect(buttons(label)).toHaveLength(0);
  });
});
