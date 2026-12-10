import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { I18nService } from '@core/i18n/i18n.service';
import { ThemeService } from '@core/theme/theme.service';
import { provideSharedTesting } from '@shared/testing/shared-test.providers';
import { SettingsModule } from '../../settings.module';
import { parseThemePreference } from './settings.vm';
import { SettingsPage } from './settings.page';

function setup() {
  TestBed.resetTestingModule();
  TestBed.configureTestingModule({ imports: [SettingsModule], providers: [...provideSharedTesting(), provideRouter([])] });
  const f = TestBed.createComponent(SettingsPage);
  f.detectChanges();
  return { f, el: f.nativeElement as HTMLElement, i18n: TestBed.inject(I18nService), theme: TestBed.inject(ThemeService) };
}

const button = (el: HTMLElement, text: string): HTMLButtonElement =>
  [...el.querySelectorAll('button')].find((b) => b.textContent?.trim() === text) as HTMLButtonElement;

describe('SettingsPage', () => {
  beforeEach(() => {
    localStorage.clear();
  });
  afterEach(() => {
    TestBed.inject(I18nService).setLanguage('vi');
    localStorage.clear();
  });

  it('hiện hai vùng Ngôn ngữ và Giao diện, mặc định Tiếng Việt và Theo hệ thống', () => {
    const { el } = setup();
    expect(el.querySelector('app-language-setting')).not.toBeNull();
    expect(el.querySelector('app-theme-setting')).not.toBeNull();
    expect(button(el, 'Tiếng Việt').getAttribute('aria-pressed')).toBe('true');
    expect(button(el, 'English').getAttribute('aria-pressed')).toBe('false');
    expect(button(el, 'Theo hệ thống').getAttribute('aria-pressed')).toBe('true');
  });

  it('chọn English → đổi ngôn ngữ ngay, lưu lại, nhãn trang chuyển tiếng Anh', () => {
    const { f, el, i18n } = setup();
    button(el, 'English').click();
    f.detectChanges();
    expect(i18n.language()).toBe('en');
    expect(localStorage.getItem('app-language')).toBe('en');
    expect(document.documentElement.lang).toBe('en');
    expect(el.textContent).toContain('Appearance');
    expect(button(el, 'English').getAttribute('aria-pressed')).toBe('true');
  });

  it('chọn Tối rồi Theo hệ thống → theme đổi ngay; Theo hệ thống xoá lựa chọn đã lưu', () => {
    const { f, el, theme } = setup();
    button(el, 'Tối').click();
    f.detectChanges();
    expect(theme.preference()).toBe('dark');
    expect(document.documentElement.dataset['theme']).toBe('dark');
    expect(localStorage.getItem('app.theme')).toBe('dark');
    expect(el.textContent).toContain('Đang hiển thị: Tối');
    button(el, 'Theo hệ thống').click();
    f.detectChanges();
    expect(theme.preference()).toBe('system');
    expect(localStorage.getItem('app.theme')).toBeNull();
  });

  it('bấm lại lựa chọn đang chọn không bỏ trống (không có trạng thái rỗng)', () => {
    const { f, el, i18n } = setup();
    button(el, 'Tiếng Việt').click();
    f.detectChanges();
    expect(i18n.language()).toBe('vi');
    expect(button(el, 'Tiếng Việt').getAttribute('aria-pressed')).toBe('true');
  });

  it('parseThemePreference chỉ nhận system/light/dark', () => {
    expect([parseThemePreference('dark'), parseThemePreference('blue'), parseThemePreference(null)]).toEqual(['dark', null, null]);
    vi.fn();
  });
});
