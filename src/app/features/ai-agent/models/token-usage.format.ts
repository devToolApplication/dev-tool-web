import type { AppLanguage } from '@core/i18n/i18n.service';

function localeOf(language: AppLanguage): string {
  return language === 'vi' ? 'vi-VN' : 'en-US';
}

export function formatTokenCount(value: number, language: AppLanguage): string {
  return new Intl.NumberFormat(localeOf(language), { maximumFractionDigits: 0 }).format(value);
}

export function formatCompactTokens(value: number, language: AppLanguage): string {
  const absolute = Math.abs(value);
  const unit = absolute >= 1_000_000_000
    ? { divisor: 1_000_000_000, vi: ' tỷ', en: 'B' }
    : absolute >= 1_000_000
      ? { divisor: 1_000_000, vi: ' tr', en: 'M' }
      : absolute >= 1_000
        ? { divisor: 1_000, vi: ' N', en: 'K' }
        : null;

  if (!unit) return formatTokenCount(value, language);

  const amount = new Intl.NumberFormat(localeOf(language), { maximumFractionDigits: 2 }).format(
    value / unit.divisor,
  );
  return `${amount}${language === 'vi' ? unit.vi : unit.en}`;
}
