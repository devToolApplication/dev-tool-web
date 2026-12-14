import type { TableConfig } from '@shared/ui/patterns/table/table-config.model';
import type { Instrument, InstrumentStats, InstrumentSync } from '../../models/instrument/instrument.model';
import { interpolate } from '../../utils/interpolate';

export const INSTRUMENTS_PAGE_SIZE = 20;
export const FEE_MAX_PCT = 5;

export type StatTone = 'ok' | 'warning' | 'danger';

/** Màu thẻ thống kê theo số: số 0 là bình thường, lỗi đồng bộ > 0 là nguy hiểm. */
export function statTones(s: InstrumentStats): { active: StatTone; backfilling: StatTone; stale: StatTone; errors: StatTone } {
  return { active: 'ok', backfilling: s.backfilling > 0 ? 'warning' : 'ok', stale: s.stale > 0 ? 'warning' : 'ok', errors: s.errors > 0 ? 'danger' : 'ok' };
}

export function syncVariant(s: InstrumentSync): 'success' | 'link' | 'warning' | 'danger' {
  return s === 'OK' ? 'success' : s === 'BACKFILLING' ? 'link' : s === 'STALE' ? 'warning' : 'danger';
}

/** "15:00 · trễ 0 phút"; chưa có nến thì "—". `t` dịch khoá có tham số `{n}`. */
export function lastCandleText(i: Pick<Instrument, 'lastClosedCandleAt' | 'lagMinutes'>, t: (key: string) => string): string {
  if (i.lastClosedCandleAt === null) return '—';
  const d = new Date(i.lastClosedCandleAt);
  const hhmm = `${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')}`;
  return i.lagMinutes === null ? hhmm : `${hhmm} · ${interpolate(t('tradeBot.instruments.lag'), { n: i.lagMinutes })}`;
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
      { key: 'symbol', header: 'tradeBot.instruments.col.symbol', type: 'text', value: (i) => i.symbol, mono: true, mobilePriority: 1, width: '110px' },
      { key: 'exchange', header: 'tradeBot.instruments.col.exchange', type: 'text', value: (i) => i.exchange, hideBelow: 'xl', width: '130px' },
      { key: 'active', header: 'tradeBot.instruments.col.active', type: 'custom', customTemplateKey: 'active', mobilePriority: 1, width: '180px' },
      { key: 'sync', header: 'tradeBot.instruments.col.sync', type: 'custom', customTemplateKey: 'sync', mobilePriority: 2, width: '140px' },
      { key: 'backfill', header: 'tradeBot.instruments.col.backfill', type: 'custom', customTemplateKey: 'backfill', mobilePriority: 3, hideBelow: 'md', width: '130px' },
      { key: 'last', header: 'tradeBot.instruments.col.lastCandle', type: 'text', value: (i) => lastCandleText(i, t), mono: true, hideBelow: 'lg', width: '180px' },
      { key: 'fee', header: 'tradeBot.instruments.col.fee', type: 'text', value: (i) => `${i.feePct}%`, align: 'end', mono: true, hideBelow: 'xl', width: '70px' },
      { key: 'slip', header: 'tradeBot.instruments.col.slippage', type: 'text', value: (i) => `${i.slippagePct}%`, align: 'end', mono: true, hideBelow: 'xl', width: '80px' },
      { key: 'actions', header: 'tradeBot.instruments.col.actions', type: 'custom', customTemplateKey: 'actions', mobilePriority: 3, width: '150px' },
    ],
  };
}
