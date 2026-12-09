import { describe, expect, it } from 'vitest';
import { anchorAsEvidence, anchorKey, anchorText, anchoredItemId, reviewItemAnchor, runAnchor } from './anchor';

describe('anchor utils', () => {
  it('anchorKey ổn định, không phụ thuộc thứ tự khoá', () => {
    expect(anchorKey({ type: 'LOSS_GROUP', ref: { dimension: 'v', bucket: 'HIGH' } })).toBe(anchorKey({ type: 'LOSS_GROUP', ref: { bucket: 'HIGH', dimension: 'v' } }));
    expect(anchorKey(runAnchor())).toBe('RUN');
    expect(anchorKey(reviewItemAnchor('w1'))).toBe('REVIEW_ITEM:reviewItemId=w1');
  });
  it('anchoredItemId chỉ với REVIEW_ITEM', () => {
    expect(anchoredItemId(reviewItemAnchor('w1'))).toBe('w1');
    expect(anchoredItemId(runAnchor())).toBeNull();
    expect(anchoredItemId({ type: 'REVIEW_ITEM', ref: {} })).toBeNull();
  });
  it('anchorAsEvidence: RUN và REVIEW_ITEM → null; còn lại giữ tham số', () => {
    expect(anchorAsEvidence(runAnchor())).toBeNull();
    expect(anchorAsEvidence(reviewItemAnchor('x'))).toBeNull();
    expect(anchorAsEvidence({ type: 'WINDOW', ref: { windowIndex: 3 } })?.params).toEqual({ windowIndex: 3 });
  });
  it('anchorText cắt ngắn nội dung ý review dài', () => {
    const t = anchorText(reviewItemAnchor('w1'), 'x'.repeat(100));
    expect(String(t.params['text']).length).toBe(48);
    expect(anchorText({ type: 'TRADE', ref: { instrumentId: 'ETHUSDT', tradeNo: 217 } }).params).toEqual({ instrumentId: 'ETHUSDT', tradeNo: '217' });
  });
});
