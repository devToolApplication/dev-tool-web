import { Component, NgModule } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { PermissionService } from '@core/auth/permission.service';
import { StyleGuideApiService } from '../../api/style-guide-api.service';
import { NovelTranslateModule } from '../../novel-translate.module';
import { dom } from '../../testing/dom';
import { StyleTabComponent } from './style-tab.component';

type StyleItem = {
  id: string;
  name: string;
  changes: { id: string; fromChapter: number; content: string; by: 'AI' | 'PERSON' }[];
};

const defaultItems: StyleItem[] = [
  {
    id: 's1',
    name: 'Thông báo trò chơi',
    changes: [{ id: 'c1', fromChapter: 500, content: 'Ngắn gọn, rõ luật chơi.', by: 'AI' }],
  },
];

function setup(
  options: {
    write?: boolean;
    failLoad?: boolean;
    items?: StyleItem[];
    edit?: () => ReturnType<typeof of>;
  } = {},
) {
  const api = {
    get: vi.fn(() =>
      options.failLoad ? throwError(() => new Error('x')) : of(options.items ?? defaultItems),
    ),
    add: vi.fn(() => of(undefined)),
    edit: vi.fn(options.edit ?? (() => of(undefined))),
    remove: vi.fn(() => of(undefined)),
    addChange: vi.fn(() => of(undefined)),
    removeChange: vi.fn(() => of(undefined)),
    suggestion: vi.fn(() => of({ translatedChapters: 0 })),
    voice: vi.fn(() => of({})),
  };
  TestBed.resetTestingModule();
  TestBed.configureTestingModule({
    imports: [NovelTranslateModule],
    providers: [
      { provide: StyleGuideApiService, useValue: api },
      { provide: PermissionService, useValue: { has: () => options.write !== false } },
    ],
  });
  const fixture = TestBed.createComponent(StyleTabComponent);
  fixture.componentRef.setInput('novelId', 'n1');
  const view = dom(fixture);
  view.settle();
  const allFields = () =>
    Array.from(document.body.querySelectorAll<HTMLInputElement>('input, textarea'));
  const fields = (label: string) =>
    allFields().filter((field) =>
      [
        field.getAttribute('aria-label'),
        document.querySelector(`label[for="${field.id}"]`)?.textContent?.trim(),
      ].includes(label),
    );
  const values = () => allFields().map((field) => field.value);
  return { api, fixture, fields, values, ...view };
}

describe('StyleTabComponent', () => {
  it('shows free-form items, author chips, the active chapter and folded history', () => {
    const { text } = setup({
      items: [
        {
          id: 's1',
          name: 'Thông báo trò chơi',
          changes: [
            { id: 'c1', fromChapter: 1, content: 'Thông báo cũ.', by: 'AI' },
            { id: 'c2', fromChapter: 500, content: 'Ngắn gọn, rõ luật chơi.', by: 'AI' },
          ],
        },
        {
          id: 's2',
          name: 'Thuật ngữ game',
          changes: [
            { id: 'c3', fromChapter: 1, content: 'Dùng từ game thủ Việt quen dùng.', by: 'PERSON' },
          ],
        },
      ],
    });

    expect(text()).toContain('Thông báo trò chơi');
    expect(text()).toContain('Ngắn gọn, rõ luật chơi.');
    expect(text()).toContain('Thuật ngữ game');
    expect(text()).toContain('Dùng từ game thủ Việt quen dùng.');
    expect(text()).toContain('AI');
    expect(text()).toContain('Bạn');
    expect(text()).toContain('Từ chương 500');
    expect(text()).toContain('1 lần trước');
    expect(text()).not.toContain('Thông báo cũ.');
  });

  it('adds an item through the API and reloads', () => {
    const { api, buttons, click, type } = setup({ items: [] });
    expect(buttons('Thêm mục')).toHaveLength(1);
    click('Thêm mục');
    type('Tên mục', 'Thuật ngữ game');
    type('Nội dung', 'Dùng từ game thủ Việt quen dùng.');
    click('Lưu');

    expect(api.add).toHaveBeenCalledWith('n1', {
      name: 'Thuật ngữ game',
      content: 'Dùng từ game thủ Việt quen dùng.',
    });
    expect(api.get).toHaveBeenCalledTimes(2);
  });

  it('shows items as text until one is edited, and cancel drops what was typed', () => {
    const { api, click, fields, text, type, values } = setup();
    expect(values()).toHaveLength(0);

    click('Sửa');
    expect(fields('Tên mục')).toHaveLength(1);
    type('Tên mục', 'Gõ dở');
    click('Huỷ');

    expect(values()).toHaveLength(0);
    expect(text()).toContain('Thông báo trò chơi');
    expect(text()).not.toContain('Gõ dở');
    expect(api.edit).not.toHaveBeenCalled();
  });

  it('edits an item through the API and reloads', () => {
    const { api, click, fields, type } = setup();
    click('Sửa');
    expect(fields('Tên mục')).toHaveLength(1);
    expect(fields('Nội dung')).toHaveLength(1);
    type('Tên mục', 'Thông báo trong game');
    type('Nội dung', 'Câu ngắn và rõ.');
    click('Lưu');

    expect(api.edit).toHaveBeenCalledWith('n1', 's1', {
      name: 'Thông báo trong game',
      content: 'Câu ngắn và rõ.',
    });
    expect(api.get).toHaveBeenCalledTimes(2);
  });

  it('asks before deleting an item, then removes it and reloads', () => {
    const { api, buttons, click } = setup();
    expect(buttons('Xoá')).toHaveLength(1);
    click('Xoá');
    expect(api.remove).not.toHaveBeenCalled();
    expect(document.body.textContent).toContain('AI sẽ không tự thêm lại mục này.');
    click('Xoá mục');

    expect(api.remove).toHaveBeenCalledWith('n1', 's1');
    expect(api.get).toHaveBeenCalledTimes(2);
  });

  it('keeps the item when the delete is cancelled', () => {
    const { api, buttons, click } = setup();
    click('Xoá');
    click('Huỷ');

    expect(api.remove).not.toHaveBeenCalled();
    expect(buttons('Xoá mục')).toHaveLength(0);
  });

  it('asks before deleting an earlier change', () => {
    const { api, click, fixture, settle } = setup({
      items: [
        {
          id: 's1',
          name: 'Thông báo',
          changes: [
            { id: 'c1', fromChapter: 1, content: 'Cách cũ.', by: 'AI' },
            { id: 'c2', fromChapter: 500, content: 'Cách mới.', by: 'AI' },
          ],
        },
      ],
    });
    const details = (fixture.nativeElement as HTMLElement).querySelector('details')!;
    details.open = true;
    details.dispatchEvent(new Event('toggle'));
    settle();
    click('Xoá lần đổi');
    expect(api.removeChange).not.toHaveBeenCalled();
    click('Xoá hẳn lần đổi');

    expect(api.removeChange).toHaveBeenCalledWith('n1', 's1', 'c1');
  });

  it('adds a chapter change through the API and reloads', () => {
    const { api, buttons, click, type, settle } = setup();
    expect(buttons('Đổi từ chương')).toHaveLength(1);
    click('Đổi từ chương');
    type('Từ chương', '500');
    type('Nội dung lần đổi', 'Dùng cách gọi mới từ chương này.');
    click('Lưu lần đổi');
    settle();

    expect(api.addChange).toHaveBeenCalledWith('n1', 's1', {
      fromChapter: 500,
      content: 'Dùng cách gọi mới từ chương này.',
    });
    expect(api.get).toHaveBeenCalledTimes(2);
  });

  it('shows a 409 message and keeps the text being edited', () => {
    const { api, click, fields, text, type, values } = setup({
      edit: () =>
        throwError(
          () =>
            new HttpErrorResponse({ status: 409, error: { errorMessage: 'Tên mục đã tồn tại.' } }),
        ),
    });
    click('Sửa');
    expect(fields('Tên mục')).toHaveLength(1);
    type('Tên mục', 'Thuật ngữ game');
    click('Lưu');

    expect(api.edit).toHaveBeenCalled();
    expect(text()).toContain('Tên mục đã tồn tại.');
    expect(values()).toContain('Thuật ngữ game');
  });

  it('is read only without NOVEL_TRANSLATE_CONFIG_WRITE', () => {
    const { buttons, text } = setup({ write: false });
    expect(text()).toContain('Ngắn gọn, rõ luật chơi.');
    for (const label of ['Thêm mục', 'Sửa', 'Lưu', 'Xoá', 'Đổi từ chương']) {
      expect(buttons(label)).toHaveLength(0);
    }
  });

  it('shows a failed load as an error', () => {
    expect(setup({ failLoad: true }).text()).toContain('Không tải được văn phong.');
  });
});

@Component({ standalone: false, template: '<nt-style-tab novelId="n1"></nt-style-tab>' })
class HostComponent {}

@NgModule({ declarations: [HostComponent], imports: [NovelTranslateModule] })
class HostModule {}

describe('StyleTabComponent layout', () => {
  it('opens the change form inside the card of the item it changes', () => {
    const { click, fixture } = setup();
    click('Đổi từ chương');

    const card = (fixture.nativeElement as HTMLElement).querySelector('app-card');
    expect(card?.querySelector('app-input-number')).not.toBeNull();
  });
});

describe('NovelTranslateModule', () => {
  it('exports the style tab so a host outside the module can render it', () => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      imports: [HostModule],
      providers: [
        {
          provide: StyleGuideApiService,
          useValue: {
            get: () => of([]),
            voice: () => of({}),
            suggestion: () => of({ translatedChapters: 0 }),
          },
        },
        { provide: PermissionService, useValue: { has: () => false } },
      ],
    });
    const fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();

    const tab = (fixture.nativeElement as HTMLElement).querySelector('nt-style-tab');
    expect(tab?.childElementCount).toBeGreaterThan(0);
  });
});
