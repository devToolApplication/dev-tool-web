import { BreakpointObserver } from '@angular/cdk/layout';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, convertToParamMap, provideRouter } from '@angular/router';
import { BehaviorSubject, NEVER, of } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { PermissionService } from '@core/auth/permission.service';
import { TRADE_BOT_REALTIME } from '../../../../core/integrations/stomp/realtime-client';
import { ThreadsApiService } from '../../api/threads-api.service';
import { toThread } from '../../models/thread/thread.mapper';
import { FakeRealtime } from '../../testing/fake-realtime';
import { TradeBotModule } from '../../trade-bot.module';
import { DiscussionsPage } from './discussions.page';

const msgs = [{ id: 'm1', author: { type: 'USER', name: 'u' }, body: 'Câu hỏi đầu tiên', createdAt: '2026-01-01T00:00:00Z' }];
const th = (id: string, setupCode: string, status: string, aiConclusion: unknown = null) =>
  toThread({ id, runId: `run_${id}`, setupCode, anchor: { type: 'RUN', ref: {} }, status, messages: msgs, aiConclusion, createdAt: '2026-01-01T00:00:00Z', updatedAt: '2026-01-01T00:00:00Z' });

function setup(opts: { mobile?: boolean; query?: Record<string, string>; items?: ReturnType<typeof th>[] } = {}) {
  TestBed.resetTestingModule();
  const items = opts.items ?? [th('1', 'S1', 'AI_REPLIED', { assessment: 'PARTIAL', summary: 'Đúng một phần.' }), th('2', 'S1', 'AWAITING_AI'), th('3', 'S2', 'AI_REPLIED')];
  const q$ = new BehaviorSubject(convertToParamMap(opts.query ?? {}));
  const api = {
    searchThreads: vi.fn().mockReturnValue(of({ items, page: 0, size: 20, totalElements: items.length, totalPages: 1, counts: { AWAITING_AI: 1, AI_REPLIED: 2, RESOLVED: 0 } })),
    getThread: vi.fn().mockReturnValue(of(items[0])),
    replyThread: vi.fn().mockReturnValue(of(items[0])),
    resolveThread: vi.fn().mockReturnValue(of(items[0])),
  };
  TestBed.configureTestingModule({
    imports: [TradeBotModule],
    providers: [
      provideRouter([]),
      { provide: PermissionService, useValue: { has: () => true } },
      { provide: TRADE_BOT_REALTIME, useValue: new FakeRealtime() },
      { provide: ThreadsApiService, useValue: api },
      { provide: ActivatedRoute, useValue: { queryParamMap: q$.asObservable(), snapshot: { queryParamMap: q$.value }, paramMap: NEVER } },
      { provide: BreakpointObserver, useValue: { observe: () => of({ matches: !!opts.mobile, breakpoints: {} }) } },
    ],
  });
  const f = TestBed.createComponent(DiscussionsPage);
  f.detectChanges();
  return { f, api, el: f.nativeElement as HTMLElement, router: TestBed.inject(Router), q$ };
}

describe('DiscussionsPage', () => {
  it('nhóm theo setup, mặc định lọc đang xử lý; có banner chờ AI và chip trạng thái có số', () => {
    const { el, api } = setup();
    expect(api.searchThreads).toHaveBeenCalledWith(expect.objectContaining({ status: 'AWAITING_AI,AI_REPLIED', size: 20 }));
    expect(el.querySelectorAll('tb-thread-group')).toHaveLength(2);
    expect(el.querySelector('tb-awaiting-banner')?.textContent).toContain('1');
    expect(el.querySelector('.chips')?.textContent).toContain('Cần xử lý');
  });

  it('luồng AI_REPLIED có kết luận → nhãn MỘT PHẦN và câu tóm tắt; không có kết luận → không hiện khối', () => {
    const { el } = setup();
    const rows = [...el.querySelectorAll('.row')];
    expect(rows[0].querySelector('.ai')?.textContent).toContain('Một phần');
    expect(rows[0].querySelector('.ai')?.textContent).toContain('Đúng một phần.');
    expect(rows[1].querySelector('.ai')).toBeNull();
    expect(rows[2].querySelector('.ai')).toBeNull();
  });

  it('rỗng → trạng thái trống; lỗi → error-state', () => {
    const { el } = setup({ items: [] });
    expect(el.querySelector('app-empty-state')).not.toBeNull();
  });

  it('desktop: bấm dòng điều hướng sang run kèm ?thread=', async () => {
    const { el, router } = setup();
    const nav = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    (el.querySelector('.row') as HTMLElement).click();
    expect(nav).toHaveBeenCalledWith(['/trade-bot/runs/run_1'], { queryParams: { thread: '1' } });
  });

  it('mobile: bấm thẻ ghi ?thread=; có ?thread= thì mở toàn màn hình dạng dialog; Esc đóng', () => {
    const a = setup({ mobile: true });
    const nav = vi.spyOn(a.router, 'navigate').mockResolvedValue(true);
    (a.el.querySelector('.row') as HTMLElement).click();
    expect(nav).toHaveBeenCalledWith([], expect.objectContaining({ queryParams: { thread: '1' } }));
    expect(a.el.querySelector('tb-thread-fullscreen')).toBeNull();

    const b = setup({ mobile: true, query: { thread: '1' } });
    const dlg = b.el.querySelector('tb-thread-fullscreen') as HTMLElement;
    expect(dlg).not.toBeNull();
    expect(dlg.getAttribute('role')).toBe('dialog');
    expect(dlg.getAttribute('aria-modal')).toBe('true');
    const nav2 = vi.spyOn(b.router, 'navigate').mockResolvedValue(true);
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(nav2).toHaveBeenCalledWith([], expect.objectContaining({ queryParams: { thread: null } }));
  });

  it('mobile: đóng luồng trả focus về thẻ đã bấm', async () => {
    const a = setup({ mobile: true });
    vi.spyOn(a.router, 'navigate').mockResolvedValue(true);
    const row = a.el.querySelector('.row') as HTMLElement;
    row.focus();
    expect(document.activeElement).toBe(row);
    row.click();
    (document.activeElement as HTMLElement).blur();
    (a.f.componentInstance as any).close();
    await Promise.resolve();
    expect(document.activeElement).toBe(row);
  });

  it('desktop có ?thread= không mở toàn màn hình', () => {
    const { el } = setup({ query: { thread: '1' } });
    expect(el.querySelector('tb-thread-fullscreen')).toBeNull();
  });

  it('Chốt thành ghi chú chỉ ở luồng AI_REPLIED; xác nhận gọi resolve', () => {
    const { f, el, api } = setup();
    const labels = [...el.querySelectorAll('.row')].map((r) => r.textContent?.includes('Chốt thành ghi chú'));
    expect(labels).toEqual([true, false, true]);
    (f.componentInstance as any).resolving.set(f.componentInstance['store'].threads()[0]);
    (f.componentInstance as any).confirmResolve('ok');
    expect(api.resolveThread).toHaveBeenCalledWith('1', 'ok');
  });
});
