import { describe, expect, it } from 'vitest';
import { render } from '../../../testing/render';
import { OpsSyncComponent } from './ops-sync.component';

const data = { lastSyncAt: Date.now() - 60_000, failing: [{ symbol: 'BTCUSDT', error: 'Timeout' }], weightUsed: 900, weightLimit: 1200, rateLimit429: 2, rateLimit418: 0 };

describe('OpsSyncComponent', () => {
  it('hiện giới hạn, mức dùng weight và coin đang lỗi kèm lý do', () => {
    const { el } = render(OpsSyncComponent, { data });
    expect(el.textContent).toContain('900/1200');
    expect(el.textContent).toContain('429 × 2');
    expect(el.textContent).toContain('BTCUSDT');
    expect(el.textContent).toContain('Timeout');
  });
  it('không có coin lỗi → không có danh sách lỗi', () => {
    expect(render(OpsSyncComponent, { data: { ...data, failing: [] } }).el.querySelector('.bad')).toBeNull();
  });
  it('chưa có dữ liệu → không dựng nội dung chi tiết', () => {
    expect(render(OpsSyncComponent, { data: null }).el.querySelector('p')).toBeNull();
  });
});
