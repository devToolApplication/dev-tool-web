import type { TableConfig } from '@shared/ui/patterns/table/table-config.model';
import type { Instrument, InstrumentSync } from '../../models/instrument/instrument.model';
import { interpolate } from '../../utils/interpolate';

export const INSTRUMENTS_PAGE_SIZE = 20;
export const FEE_MAX_PCT = 5;

export function syncVariant(s: InstrumentSync): 'success' | 'link' | 'warning' | 'danger' | 'muted' {
  if (s === 'PENDING') return 'muted';
  return s === 'OK' ? 'success' : s === 'BACKFILLING' ? 'link' : s === 'STALE' ? 'warning' : 'danger';
}

/** Tuổi của nến đóng gần nhất: phút, giờ hoặc ngày; chưa có nến thì "—". */
export function candleAge(i: Pick<Instrument, 'lastClosedCandleAt' | 'lagMinutes'>, t: (key: string) => string): string {
  const m = i.lagMinutes;
  if (i.lastClosedCandleAt === null || m === null) return '—';
  const [key, n] = m < 60 ? ['minutes', m] : m < 1440 ? ['hours', Math.floor(m / 60)] : ['days', Math.floor(m / 1440)];
  return interpolate(t(`tradeBot.instruments.age.${key}`), { n });
}

/** Đang tải thì hiện tiến độ lần tải; còn lại hiện số tháng dữ liệu đang có. */
function historyText(i: Instrument): string {
  if (i.syncState === 'BACKFILLING' && i.monthsTotal > 0) return `${i.monthsDone}/${i.monthsTotal}`;
  return i.historyMonths === null ? '—' : String(i.historyMonths);
}

/** Coin cần người xử lý: đồng bộ lỗi trước, rồi dữ liệu chậm. */
export function needsAttention(rows: readonly Instrument[]): Instrument[] {
  const rank = (i: Instrument): number => (i.syncState === 'ERROR' ? 0 : i.stale || i.syncState === 'STALE' ? 1 : 2);
  return rows.filter((i) => rank(i) < 2).sort((a, b) => rank(a) - rank(b));
}

export function backfillPct(i: Pick<Instrument, 'monthsDone' | 'monthsTotal'>): number {
  return i.monthsTotal > 0 ? Math.min(100, Math.max(0, Math.round((i.monthsDone / i.monthsTotal) * 100))) : 0;
}

export function validateFee(v: number | null): string | null {
  return v === null || !Number.isFinite(v) || v < 0 || v > FEE_MAX_PCT ? 'tradeBot.instruments.feeRange' : null;
}

/** Nút nhanh của ô chọn ngày tải lại: số tháng lùi về trước. */
export const RESYNC_PRESETS: readonly { readonly key: string; readonly months: number }[] = [
  { key: 'tradeBot.instruments.preset1m', months: 1 },
  { key: 'tradeBot.instruments.preset3m', months: 3 },
  { key: 'tradeBot.instruments.preset1y', months: 12 },
];

/** `YYYY-MM-DD` theo ngày địa phương của người dùng (không đổi sang UTC để không lệch ngày). */
export function toResyncDate(d: Date): string {
  const pad = (n: number): string => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** Ngày cách `now` đúng `months` tháng; ngày vượt cuối tháng đích thì kẹp về cuối tháng đó. */
export function presetDate(months: number, now: Date = new Date()): Date {
  const target = new Date(now.getFullYear(), now.getMonth() - months, 1);
  const lastDay = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
  return new Date(target.getFullYear(), target.getMonth(), Math.min(now.getDate(), lastDay));
}

/** Ngày tải lại: phải chọn và không ở tương lai (so theo ngày địa phương, hôm nay hợp lệ). */
export function validateResyncDate(d: Date | null, now = Date.now()): string | null {
  if (!d) return 'tradeBot.instruments.fromRequired';
  return toResyncDate(d) > toResyncDate(new Date(now)) ? 'tradeBot.instruments.fromFuture' : null;
}

export function buildInstrumentsTableConfig(t: (key: string) => string = (k) => k): TableConfig<Instrument> {
  return {
    rowKey: (i) => i.id,
    mobileLayout: 'cards',
    emptyTitle: 'tradeBot.instruments.empty',
    emptyDescription: 'tradeBot.instruments.emptyHint',
    rowClass: (i) => (i.syncState === 'ERROR' ? 'is-danger' : i.stale || i.syncState === 'STALE' ? 'is-warning' : null),
    columns: [
      { key: 'active', header: 'tradeBot.instruments.col.active', type: 'custom', customTemplateKey: 'active', width: '80px', mobilePriority: 2, cardAside: true },
      { key: 'symbol', header: 'tradeBot.instruments.col.symbol', type: 'text', value: (i) => i.symbol, mono: true, mobilePriority: 1, width: '1.2fr' },
      { key: 'sync', header: 'tradeBot.instruments.col.sync', type: 'custom', customTemplateKey: 'sync', mobilePriority: 2, width: '1.2fr' },
      { key: 'backfill', header: 'tradeBot.instruments.col.backfill', type: 'text', value: historyText, align: 'end', mono: true, hideBelow: 'md', width: '1fr' },
      { key: 'last', header: 'tradeBot.instruments.col.lastCandle', type: 'text', value: (i) => candleAge(i, t), align: 'end', mono: true, hideBelow: 'md', width: '1.2fr' },
      { key: 'actions', header: 'tradeBot.instruments.col.actions', type: 'custom', customTemplateKey: 'actions', mobilePriority: 3, width: '80px', align: 'end' },
    ],
  };
}
