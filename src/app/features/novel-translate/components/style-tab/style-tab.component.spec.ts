import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { PermissionService } from '@core/auth/permission.service';
import { StyleGuideApiService } from '../../api/style-guide-api.service';
import { NovelTranslateModule } from '../../novel-translate.module';
import { dom } from '../../testing/dom';
import { StyleTabComponent } from './style-tab.component';

function setup(options: { write?: boolean; fail?: boolean } = {}) {
  const api = {
    get: vi.fn(() => (options.fail ? throwError(() => new Error('x')) : of({ tone: { value: 'hài', by: 'AI' } }))),
    set: vi.fn(() => of(undefined)),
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
  return { api, fixture, ...view };
}

describe('StyleTabComponent', () => {
  it('saves a changed field and reloads', () => {
    const { type, click, buttons, api, text } = setup();
    expect(text()).toContain('AI');
    expect(buttons('Lưu').every((b) => b.disabled)).toBe(true);
    type('Giọng văn', 'trang trọng');
    click('Lưu', 5);
    expect(api.set).toHaveBeenCalledWith('n1', 'tone', 'trang trọng');
    expect(api.get).toHaveBeenCalledTimes(2);
  });

  it('is read only without NOVEL_TRANSLATE_CONFIG_WRITE', () => {
    const { buttons, text } = setup({ write: false });
    expect(text()).toContain('hài');
    expect(buttons('Lưu')).toHaveLength(0);
  });

  it('shows a failed load as an error', () => {
    expect(setup({ fail: true }).text()).toContain('Không tải được văn phong.');
  });
});
