import { InjectionToken } from '@angular/core';

export interface MockRequest {
  readonly method: string;
  /** Đường dẫn sau tiền tố API (không có query), ví dụ `/setups/BRK`. */
  readonly path: string;
  readonly admin: boolean;
  readonly params: Readonly<Record<string, string>>;
  readonly query: ReadonlyMap<string, string>;
  readonly body: unknown;
}

export interface MockResult {
  readonly status?: number;
  readonly data?: unknown;
  /** Body trả nguyên văn, không bọc envelope (ví dụ trang HTML của báo cáo). */
  readonly raw?: string;
  readonly errorCode?: string;
  readonly errorMessage?: string;
}

export interface MockHandler {
  readonly method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  /** Mẫu đường dẫn có tham số, ví dụ `/setups/:code/approve`. */
  readonly pattern: string;
  readonly handle: (req: MockRequest) => MockResult | unknown;
}

/** Mỗi plan (P4/P5) đăng ký handler của mình qua token multi này. */
export const TRADE_BOT_MOCK_HANDLERS = new InjectionToken<MockHandler[][]>('TRADE_BOT_MOCK_HANDLERS');

export function matchPattern(pattern: string, path: string): Record<string, string> | null {
  const a = pattern.split('/').filter(Boolean);
  const b = path.split('/').filter(Boolean);
  if (a.length !== b.length) return null;
  const params: Record<string, string> = {};
  for (let i = 0; i < a.length; i++) {
    if (a[i].startsWith(':')) params[a[i].slice(1)] = decodeURIComponent(b[i]);
    else if (a[i] !== b[i]) return null;
  }
  return params;
}
