import { Injectable, signal } from '@angular/core';

export const THEME_MODE_STORAGE_KEY = 'app.theme';

export type ThemeMode = 'light' | 'dark';
/** Lựa chọn của người dùng: `system` = theo hệ điều hành. */
export type ThemePreference = ThemeMode | 'system';

@Injectable({ providedIn: 'root' })
export class ThemeService {
  private readonly root = document.documentElement;
  private readonly mediaQuery =
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(prefers-color-scheme: dark)')
      : null;
  private readonly modeState = signal<ThemeMode>('light');
  private readonly preferenceState = signal<ThemePreference>('system');

  readonly mode = this.modeState.asReadonly();
  readonly preference = this.preferenceState.asReadonly();

  constructor() {
    const saved = this.readSaved();
    this.preferenceState.set(saved ?? 'system');
    this.apply(saved ?? this.systemMode());
    this.watchSystemTheme();
  }

  get isDarkMode(): boolean {
    return this.modeState() === 'dark';
  }

  get themeMode(): ThemeMode {
    return this.modeState();
  }

  setMode(mode: ThemeMode): void {
    this.setPreference(mode);
  }

  /** `system` xoá lựa chọn đã lưu và theo hệ điều hành; light/dark được lưu lại. */
  setPreference(preference: ThemePreference): void {
    this.preferenceState.set(preference);
    this.apply(preference === 'system' ? this.systemMode() : preference);
    try {
      if (preference === 'system') localStorage.removeItem(THEME_MODE_STORAGE_KEY);
      else localStorage.setItem(THEME_MODE_STORAGE_KEY, preference);
    } catch {
      // localStorage bị chặn: giữ chế độ trong phiên.
    }
  }

  toggle(): void {
    this.setMode(this.modeState() === 'dark' ? 'light' : 'dark');
  }

  setThemeMode(mode: ThemeMode): void {
    this.setMode(mode);
  }

  setDarkMode(enabled: boolean): void {
    this.setMode(enabled ? 'dark' : 'light');
  }

  toggleDarkMode(): void {
    this.toggle();
  }

  private apply(mode: ThemeMode): void {
    this.modeState.set(mode);
    this.root.dataset['theme'] = mode;
  }

  private systemMode(): ThemeMode {
    return this.mediaQuery?.matches ? 'dark' : 'light';
  }

  private readSaved(): ThemeMode | null {
    try {
      const value = localStorage.getItem(THEME_MODE_STORAGE_KEY);
      return value === 'light' || value === 'dark' ? value : null;
    } catch {
      return null;
    }
  }

  private watchSystemTheme(): void {
    this.mediaQuery?.addEventListener?.('change', (event) => {
      if (this.preferenceState() === 'system') {
        this.apply(event.matches ? 'dark' : 'light');
      }
    });
  }
}
