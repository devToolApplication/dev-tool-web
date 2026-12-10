import type { AppLanguage } from '@core/i18n/i18n.service';
import type { ThemePreference } from '@core/theme/theme.service';

/** Nhãn ngôn ngữ luôn hiện bằng chính ngôn ngữ đó để người dùng tìm được dù đang ở ngôn ngữ lạ. */
export const LANGUAGE_OPTIONS: readonly { readonly value: AppLanguage; readonly label: string }[] = [
  { value: 'vi', label: 'Tiếng Việt' },
  { value: 'en', label: 'English' },
];

export const THEME_PREFERENCES: readonly ThemePreference[] = ['system', 'light', 'dark'];

export function parseThemePreference(value: unknown): ThemePreference | null {
  return THEME_PREFERENCES.find((p) => p === value) ?? null;
}
