import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { THEME_MODE_STORAGE_KEY, ThemeService } from './theme.service';

function mockSystemDark(dark: boolean): void {
  vi.stubGlobal(
    'matchMedia',
    vi.fn().mockReturnValue({ matches: dark, addEventListener: vi.fn() }),
  );
  window.matchMedia = globalThis.matchMedia;
}

function create(): ThemeService {
  TestBed.resetTestingModule();
  return TestBed.inject(ThemeService);
}

describe('ThemeService', () => {
  beforeEach(() => {
    localStorage.clear();
    delete document.documentElement.dataset['theme'];
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('theo hệ thống tối khi chưa lưu', () => {
    mockSystemDark(true);
    const svc = create();
    expect(svc.mode()).toBe('dark');
    expect(document.documentElement.dataset['theme']).toBe('dark');
  });

  it('toggle() đổi sang light và lưu khoá app.theme', () => {
    mockSystemDark(true);
    const svc = create();
    svc.toggle();
    expect(svc.mode()).toBe('light');
    expect(localStorage.getItem(THEME_MODE_STORAGE_KEY)).toBe('light');
  });

  it('bỏ qua giá trị đã lưu không hợp lệ', () => {
    mockSystemDark(false);
    localStorage.setItem(THEME_MODE_STORAGE_KEY, 'blue');
    expect(create().mode()).toBe('light');
  });

  it('không ném lỗi khi localStorage bị chặn', () => {
    mockSystemDark(true);
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    const svc = create();
    expect(svc.mode()).toBe('dark');
    expect(() => svc.setMode('light')).not.toThrow();
    expect(svc.mode()).toBe('light');
  });

  it('preference: mặc định "system"; chọn light/dark thì lưu, chọn system thì xoá khoá và theo hệ thống', () => {
    mockSystemDark(true);
    const svc = create();
    expect(svc.preference()).toBe('system');
    svc.setPreference('light');
    expect(svc.preference()).toBe('light');
    expect(svc.mode()).toBe('light');
    expect(localStorage.getItem(THEME_MODE_STORAGE_KEY)).toBe('light');
    svc.setPreference('system');
    expect(svc.preference()).toBe('system');
    expect(svc.mode()).toBe('dark');
    expect(localStorage.getItem(THEME_MODE_STORAGE_KEY)).toBeNull();
  });

  it('preference đọc lại từ giá trị đã lưu; đổi hệ thống chỉ có tác dụng khi đang "system"', () => {
    const listeners: ((e: { matches: boolean }) => void)[] = [];
    vi.stubGlobal('matchMedia', vi.fn().mockReturnValue({ matches: false, addEventListener: (_: string, fn: (e: { matches: boolean }) => void) => listeners.push(fn) }));
    window.matchMedia = globalThis.matchMedia;
    localStorage.setItem(THEME_MODE_STORAGE_KEY, 'dark');
    const svc = create();
    expect(svc.preference()).toBe('dark');
    listeners.forEach((l) => l({ matches: false }));
    expect(svc.mode()).toBe('dark');
    svc.setPreference('system');
    listeners.forEach((l) => l({ matches: true }));
    expect(svc.mode()).toBe('dark');
    listeners.forEach((l) => l({ matches: false }));
    expect(svc.mode()).toBe('light');
  });
});
