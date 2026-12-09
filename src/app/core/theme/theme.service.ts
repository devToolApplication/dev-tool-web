import { Injectable, signal } from '@angular/core';

export const THEME_MODE_STORAGE_KEY = 'app.theme';

export type ThemeMode = 'light' | 'dark';

@Injectable({ providedIn: 'root' })
export class ThemeService {
  private readonly root = document.documentElement;
  private readonly mediaQuery =
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(prefers-color-scheme: dark)')
      : null;
  private readonly modeState = signal<ThemeMode>('light');
  private userChose = false;

  readonly mode = this.modeState.asReadonly();

  constructor() {
    const saved = this.readSaved();
    this.userChose = saved !== null;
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
    this.userChose = true;
    this.apply(mode);
    try {
      localStorage.setItem(THEME_MODE_STORAGE_KEY, mode);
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
      if (!this.userChose) {
        this.apply(event.matches ? 'dark' : 'light');
      }
    });
  }
}
