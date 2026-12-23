/** Đủ lâu để tab mới đọc xong rồi mới thu hồi địa chỉ tạm. */
export const REVOKE_DELAY_MS = 60_000;

/** Mở một trang HTML đã tải sẵn trong tab mới. */
export function openHtml(win: Window & typeof globalThis, html: string): void {
  const url = win.URL.createObjectURL(new Blob([html], { type: 'text/html;charset=utf-8' }));
  win.open(url, '_blank', 'noopener');
  win.setTimeout(() => win.URL.revokeObjectURL(url), REVOKE_DELAY_MS);
}
