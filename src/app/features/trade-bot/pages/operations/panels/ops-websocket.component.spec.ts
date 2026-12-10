import { describe, expect, it } from 'vitest';
import { render } from '../../../testing/render';
import { OpsWebsocketComponent } from './ops-websocket.component';

const data = { state: 'CONNECTED', connections: 3, streams: 24, reconnects24h: 1, latencyP95Ms: 180, staleSymbols: ['ADAUSDT'] };

describe('OpsWebsocketComponent', () => {
  it('hiện kết nối, độ trễ p95 và coin bị cũ', () => {
    const { el } = render(OpsWebsocketComponent, { data, points: [] });
    expect(el.textContent).toContain('3 · 24');
    expect(el.textContent).toContain('180 ms');
    expect(el.textContent).toContain('ADAUSDT');
  });
  it('không có coin cũ → không có chip cảnh báo', () => {
    expect(render(OpsWebsocketComponent, { data: { ...data, staleSymbols: [] }, points: [] }).el.querySelectorAll('li').length).toBe(0);
  });
});
