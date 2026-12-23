import { describe, expect, it, vi } from 'vitest';
import { REVOKE_DELAY_MS, openHtml } from './open-html';

describe('openHtml', () => {
  it('mở blob text/html trong tab mới, thu hồi địa chỉ sau một lúc', () => {
    const later: { run: () => void; ms: number }[] = [];
    const win = {
      URL: { createObjectURL: vi.fn().mockReturnValue('blob:1'), revokeObjectURL: vi.fn() },
      open: vi.fn(),
      setTimeout: (run: () => void, ms: number) => later.push({ run, ms }),
    };
    openHtml(win as unknown as Window & typeof globalThis, '<p>ok</p>');
    expect((win.URL.createObjectURL.mock.calls[0][0] as Blob).type).toBe('text/html;charset=utf-8');
    expect(win.open).toHaveBeenCalledWith('blob:1', '_blank', 'noopener');
    expect(win.URL.revokeObjectURL).not.toHaveBeenCalled();
    expect(later[0].ms).toBe(REVOKE_DELAY_MS);
    later[0].run();
    expect(win.URL.revokeObjectURL).toHaveBeenCalledWith('blob:1');
  });
});
