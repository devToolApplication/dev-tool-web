import type { Evidence } from '../models/review/review.model';
import { TRADE_BOT_ROUTES } from '../trade-bot.constants';
import type { TradeBotLink } from '../trade-bot.constants';

/** Kết quả bấm bằng chứng (REQ-022): điều hướng hoặc mở ngăn lệnh. `null` = không dùng được. */
export type EvidenceTarget =
  | { readonly kind: 'link'; readonly link: TradeBotLink }
  | { readonly kind: 'trade'; readonly instrumentId: string; readonly tradeNo: number };

const str = (v: unknown): string | null => (typeof v === 'string' && v ? v : typeof v === 'number' ? String(v) : null);

export function evidenceTarget(e: Evidence, runId: string): EvidenceTarget | null {
  const p = e.params ?? {};
  switch (e.type) {
    case 'TRADES_FILTER': {
      const query: Record<string, string> = { tab: 'trades' };
      for (const [k, v] of Object.entries(p)) {
        const s = str(v);
        if (s) query[k] = s;
      }
      return { kind: 'link', link: TRADE_BOT_ROUTES.run(runId, query) };
    }
    case 'LOSS_GROUP': {
      const dimension = str(p['dimension']);
      const bucket = str(p['bucket']);
      return dimension && bucket ? { kind: 'link', link: TRADE_BOT_ROUTES.run(runId, { tab: 'loss', dimension, bucket }) } : null;
    }
    case 'TRADE': {
      const instrumentId = str(p['instrumentId']);
      const tradeNo = Number(p['tradeNo']);
      return instrumentId && Number.isInteger(tradeNo) && tradeNo > 0 ? { kind: 'trade', instrumentId, tradeNo } : null;
    }
    case 'WINDOW': {
      const w = str(p['windowIndex']);
      return w ? { kind: 'link', link: TRADE_BOT_ROUTES.run(runId, { tab: 'metrics', window: w }) } : null;
    }
    case 'INSTRUMENT': {
      const id = str(p['instrumentId']);
      return id ? { kind: 'link', link: TRADE_BOT_ROUTES.run(runId, { tab: 'instruments', instrument: id }) } : null;
    }
    case 'CHART_RANGE': {
      const instrumentId = str(p['instrumentId']);
      if (!instrumentId) return null;
      const query: Record<string, string> = { instrument: instrumentId, run: runId };
      for (const k of ['tf', 'from', 'to']) {
        const s = str(p[k]);
        if (s) query[k] = s;
      }
      return { kind: 'link', link: TRADE_BOT_ROUTES.chart(query) };
    }
    default:
      return null;
  }
}
