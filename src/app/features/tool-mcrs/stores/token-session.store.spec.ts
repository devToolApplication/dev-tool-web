import { Subject, of, throwError } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { PermissionService } from '@core/auth/permission.service';
import { DocumentVisibilityService } from '@core/browser/document-visibility.service';
import { I18nService } from '@core/i18n/i18n.service';
import { ClipboardService } from '@core/integrations/clipboard/clipboard.service';
import { ToastService } from '@core/notifications/toast.service';
import { TokenClientsApiService } from '../api/token-clients-api.service';
import type { TokenInfo } from '../models/token-client.model';
import { ConnectionStore } from './connection.store';
import { TokenSessionStore } from './token-session.store';

const NOW = new Date('2026-12-16T10:00:00Z').getTime();

function token(overrides: Partial<TokenInfo> = {}): TokenInfo {
  return {
    clientId: 'tool-mcrs',
    accessToken: 'SECRET-TOKEN',
    tokenType: 'Bearer',
    issuedAt: new Date(NOW),
    expiresAt: new Date(NOW + 300_000),
    expiresInSeconds: 300,
    fromCache: false,
    ...overrides,
  };
}

describe('TokenSessionStore', () => {
  let visible$: Subject<boolean>;
  let allowed: boolean;
  let api: { getToken: ReturnType<typeof vi.fn>; refreshToken: ReturnType<typeof vi.fn> };
  let clipboard: { copyText: ReturnType<typeof vi.fn> };
  let connections: { recordTokenSuccess: ReturnType<typeof vi.fn> };
  let toast: { success: ReturnType<typeof vi.fn> };

  function store(): TokenSessionStore {
    return TestBed.inject(TokenSessionStore);
  }

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(NOW);
    visible$ = new Subject<boolean>();
    allowed = true;
    api = { getToken: vi.fn(() => of(token())), refreshToken: vi.fn(() => of(token({ accessToken: 'NEW-TOKEN' }))) };
    clipboard = { copyText: vi.fn(() => true) };
    connections = { recordTokenSuccess: vi.fn() };
    toast = { success: vi.fn() };
    TestBed.configureTestingModule({
      providers: [
        TokenSessionStore,
        { provide: TokenClientsApiService, useValue: api },
        { provide: ConnectionStore, useValue: connections },
        { provide: PermissionService, useValue: { has: () => allowed } },
        { provide: ClipboardService, useValue: clipboard },
        { provide: DocumentVisibilityService, useValue: { isVisible$: visible$.asObservable() } },
        { provide: I18nService, useValue: { t: (key: string) => key } },
        { provide: ToastService, useValue: toast },
      ],
    });
  });

  afterEach(() => vi.useRealTimers());

  it('revealToken: gọi GET một lần, giữ token trong bộ nhớ và ghi nhận thành công', () => {
    store().revealToken('tool-mcrs');
    expect(api.getToken).toHaveBeenCalledTimes(1);
    expect(store().tokens()['tool-mcrs']?.value).toBe('SECRET-TOKEN');
    expect(store().busy()['tool-mcrs']).toBeNull();
    expect(connections.recordTokenSuccess).toHaveBeenCalled();
  });

  it('revealToken: gọi lại khi đang hiện không gọi API thêm', () => {
    store().revealToken('tool-mcrs');
    store().revealToken('tool-mcrs');
    expect(api.getToken).toHaveBeenCalledTimes(1);
  });

  it('không có quyền TOOL_TOKEN_READ thì không gọi API và không có token', () => {
    allowed = false;
    store().revealToken('tool-mcrs');
    store().copyToken('tool-mcrs');
    store().refreshToken('tool-mcrs');
    expect(api.getToken).not.toHaveBeenCalled();
    expect(api.refreshToken).not.toHaveBeenCalled();
    expect(store().tokens()).toEqual({});
  });

  it('hideToken: xóa token khỏi bộ nhớ', () => {
    store().revealToken('tool-mcrs');
    store().hideToken('tool-mcrs');
    expect(store().tokens()['tool-mcrs']).toBeUndefined();
  });

  it('tự ẩn sau 30 giây', () => {
    store().revealToken('tool-mcrs');
    vi.advanceTimersByTime(29_999);
    expect(store().tokens()['tool-mcrs']).toBeDefined();
    vi.advanceTimersByTime(1);
    expect(store().tokens()['tool-mcrs']).toBeUndefined();
  });

  it('tự ẩn sớm hơn khi token hết hạn trước 30 giây', () => {
    api.getToken.mockReturnValue(of(token({ expiresAt: new Date(NOW + 5_000) })));
    store().revealToken('tool-mcrs');
    vi.advanceTimersByTime(5_000);
    expect(store().tokens()['tool-mcrs']).toBeUndefined();
  });

  it('token đã hết hạn khi nhận về thì không hiển thị và báo lỗi', () => {
    api.getToken.mockReturnValue(of(token({ expiresAt: new Date(NOW - 1) })));
    store().revealToken('tool-mcrs');
    expect(store().tokens()['tool-mcrs']).toBeUndefined();
    expect(store().errors()['tool-mcrs']).toBe('toolMcrs.connection.token.expired');
  });

  it('refreshToken: gọi POST và thay token cũ bằng token mới', () => {
    store().revealToken('tool-mcrs');
    store().refreshToken('tool-mcrs');
    expect(api.refreshToken).toHaveBeenCalledTimes(1);
    expect(store().tokens()['tool-mcrs']?.value).toBe('NEW-TOKEN');
  });

  it('copyToken: lấy token, sao chép và báo thành công, không hiện token', () => {
    store().copyToken('tool-mcrs');
    expect(clipboard.copyText).toHaveBeenCalledWith('SECRET-TOKEN');
    expect(toast.success).toHaveBeenCalledWith('toolMcrs.connection.token.copied');
    expect(store().tokens()['tool-mcrs']).toBeUndefined();
  });

  it('copyToken: sao chép lỗi thì báo lỗi, không báo thành công', () => {
    clipboard.copyText.mockReturnValue(false);
    store().copyToken('tool-mcrs');
    expect(toast.success).not.toHaveBeenCalled();
    expect(store().errors()['tool-mcrs']).toBe('toolMcrs.connection.token.copyFailed');
  });

  it('API lỗi: lưu thông báo lỗi, gỡ busy và không giữ token', () => {
    api.getToken.mockReturnValue(throwError(() => new Error('boom')));
    store().revealToken('tool-mcrs');
    expect(store().errors()['tool-mcrs']).toBeTruthy();
    expect(store().busy()['tool-mcrs']).toBeNull();
    expect(store().tokens()['tool-mcrs']).toBeUndefined();
  });

  it('tab ẩn từ 30 giây trở lên thì xóa mọi token khi quay lại', () => {
    store().revealToken('tool-mcrs');
    visible$.next(false);
    vi.setSystemTime(NOW + 31_000);
    visible$.next(true);
    expect(store().tokens()).toEqual({});
  });

  it('tab ẩn ngắn hơn 30 giây thì giữ token', () => {
    store().revealToken('tool-mcrs');
    visible$.next(false);
    vi.setSystemTime(NOW + 10_000);
    visible$.next(true);
    expect(store().tokens()['tool-mcrs']).toBeDefined();
  });

  it('hai client có token độc lập', () => {
    api.getToken.mockImplementation((id: string) => of(token({ clientId: id as 'tool-mcrs', accessToken: `T-${id}` })));
    store().revealToken('tool-mcrs');
    store().revealToken('trade-bot-ai');
    store().hideToken('tool-mcrs');
    expect(store().tokens()['tool-mcrs']).toBeUndefined();
    expect(store().tokens()['trade-bot-ai']?.value).toBe('T-trade-bot-ai');
  });

  it('không ghi token vào localStorage hay sessionStorage', () => {
    store().revealToken('tool-mcrs');
    expect(JSON.stringify({ ...localStorage })).not.toContain('SECRET-TOKEN');
    expect(JSON.stringify({ ...sessionStorage })).not.toContain('SECRET-TOKEN');
  });
});
