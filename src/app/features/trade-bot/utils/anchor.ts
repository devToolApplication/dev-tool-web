import type { Anchor } from '../models/thread/thread.model';
import type { Evidence } from '../models/review/review.model';

/** Khoá ổn định của chỗ gắn (dùng cho nháp và so sánh). */
export function anchorKey(a: Anchor): string {
  const ref = Object.entries(a.ref)
    .sort(([x], [y]) => x.localeCompare(y))
    .map(([k, v]) => `${k}=${v}`)
    .join('&');
  return ref ? `${a.type}:${ref}` : a.type;
}

/** BE cần cả `reviewId` khi tạo luồng gắn vào một ý review. */
export const reviewItemAnchor = (id: string, reviewId?: string | null): Anchor => ({ type: 'REVIEW_ITEM', ref: reviewId ? { reviewId, reviewItemId: id } : { reviewItemId: id } });
export const runAnchor = (): Anchor => ({ type: 'RUN', ref: {} });

/** Id ý review mà luồng gắn vào, hoặc null. */
export function anchoredItemId(a: Anchor): string | null {
  return a.type === 'REVIEW_ITEM' && typeof a.ref['reviewItemId'] === 'string' ? (a.ref['reviewItemId'] as string) : null;
}

/** Chuyển chỗ gắn (không phải ý review) thành bằng chứng để dùng chung điều hướng. */
export function anchorAsEvidence(a: Anchor): Evidence | null {
  if (a.type === 'REVIEW_ITEM' || a.type === 'RUN') return null;
  return { type: a.type, label: '', count: null, params: a.ref };
}

export interface AnchorText {
  readonly key: string;
  readonly params: Readonly<Record<string, string | number>>;
}

export function anchorText(a: Anchor, reviewItemText?: string | null): AnchorText {
  const r = a.ref;
  switch (a.type) {
    case 'REVIEW_ITEM':
      return { key: 'tradeBot.anchor.REVIEW_ITEM', params: { text: truncate(plain(reviewItemText ?? String(r['reviewItemId'] ?? '')), 48) } };
    case 'LOSS_GROUP':
      return { key: 'tradeBot.anchor.LOSS_GROUP', params: { dimension: String(r['dimension'] ?? ''), bucket: String(r['bucket'] ?? '') } };
    case 'TRADE':
      return { key: 'tradeBot.anchor.TRADE', params: { instrumentId: String(r['instrumentId'] ?? ''), tradeNo: String(r['tradeNo'] ?? '') } };
    case 'WINDOW':
      return { key: 'tradeBot.anchor.WINDOW', params: { window: String(r['windowIndex'] ?? '') } };
    case 'INSTRUMENT':
      return { key: 'tradeBot.anchor.INSTRUMENT', params: { instrumentId: String(r['instrumentId'] ?? '') } };
    default:
      return { key: 'tradeBot.anchor.RUN', params: {} };
  }
}

/** Bỏ ký hiệu markdown rút gọn để nhãn không lộ `**`. */
function plain(s: string): string {
  return s.replace(/[*_`]/g, '').replace(/\s+/g, ' ').trim();
}

function truncate(s: string, n: number): string {
  return s.length > n ? `${s.slice(0, n - 1)}…` : s;
}

/** Chữ hiển thị cho chỗ gắn; `t` là hàm dịch, tham số dạng `{name}`. */
export function anchorLabel(a: Anchor, t: (key: string) => string, reviewItemText?: string | null): string {
  const { key, params } = anchorText(a, reviewItemText);
  return Object.entries(params).reduce((acc, [k, v]) => acc.split(`{${k}}`).join(String(v)), t(key));
}
