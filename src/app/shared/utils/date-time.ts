import { DateTime, Settings } from 'luxon';

Settings.defaultLocale = 'en';

export type TimeZoneMode = 'local' | 'utc';
export type DateLocale = 'vi' | 'en';

const DASH = '—';

type DateTimeValue = string | Date | null | undefined;

export function formatTime(value: DateTimeValue): string {
  return parse(value)?.toFormat('HH:mm') ?? DASH;
}

function parse(value: DateTimeValue, zone: TimeZoneMode = 'local'): DateTime | null {
  if (!value) {
    return null;
  }
  const dt = value instanceof Date ? DateTime.fromJSDate(value) : DateTime.fromISO(value, { setZone: false });
  if (!dt.isValid) {
    return null;
  }
  return zone === 'utc' ? dt.toUTC() : dt.toLocal();
}

export function formatDateTime(value: DateTimeValue, zone: TimeZoneMode = 'local'): string {
  return parse(value, zone)?.toFormat('dd/MM/yyyy HH:mm') ?? DASH;
}

export function formatDateTimeSeconds(value: DateTimeValue, zone: TimeZoneMode = 'local'): string {
  return parse(value, zone)?.toFormat('dd/MM/yyyy HH:mm:ss') ?? DASH;
}

export function formatDate(value: DateTimeValue, zone: TimeZoneMode = 'local'): string {
  return parse(value, zone)?.toFormat('dd/MM/yyyy') ?? DASH;
}

export function formatMonthDay(value: string, locale: DateLocale = 'vi'): string {
  const date = DateTime.fromISO(value, { zone: 'utc' });
  return date.isValid
    ? date.setLocale(locale).toLocaleString({ month: 'numeric', day: 'numeric' })
    : DASH;
}

const RELATIVE: Record<DateLocale, Record<string, (n: number) => string>> = {
  vi: {
    now: () => 'vừa xong',
    min: (n) => `${n} phút trước`,
    hour: (n) => `${n} giờ trước`,
    yesterday: () => 'hôm qua',
    day: (n) => `${n} ngày trước`,
  },
  en: {
    now: () => 'just now',
    min: (n) => `${n} min ago`,
    hour: (n) => `${n} h ago`,
    yesterday: () => 'yesterday',
    day: (n) => `${n} days ago`,
  },
};

export function formatRelativeTime(
  iso: string | null | undefined,
  now: Date = new Date(),
  locale: DateLocale = 'vi',
): string {
  const dt = parse(iso);
  if (!dt) {
    return DASH;
  }
  const t = RELATIVE[locale];
  const diffMs = Math.max(0, now.getTime() - dt.toMillis());
  const minutes = Math.floor(diffMs / 60000);
  if (minutes < 1) return t['now'](0);
  if (minutes < 60) return t['min'](minutes);
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return t['hour'](hours);
  const days = Math.floor(hours / 24);
  if (days === 1) return t['yesterday'](1);
  if (days <= 7) return t['day'](days);
  return dt.toFormat('dd/MM');
}

/** 102000 → "1:42"; ≥ 1 giờ → "2 giờ 05". */
export function formatDuration(ms: number | null | undefined): string {
  if (typeof ms !== 'number' || !Number.isFinite(ms) || ms < 0) {
    return DASH;
  }
  const totalSec = Math.floor(ms / 1000);
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  if (h > 0) {
    return `${h} giờ ${String(m).padStart(2, '0')}`;
  }
  return `${m}:${String(s).padStart(2, '0')}`;
}
