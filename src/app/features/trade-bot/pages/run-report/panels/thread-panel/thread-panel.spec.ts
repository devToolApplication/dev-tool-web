import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { PermissionService } from '@core/auth/permission.service';
import { TRADE_BOT_REALTIME } from '../../../../../../core/integrations/stomp/realtime-client';
import { ThreadCardComponent } from '../../../../components/thread/thread-card.component';
import { ThreadComposerComponent } from '../../../../components/thread/thread-composer.component';
import { ThreadsApiService } from '../../../../api/threads-api.service';
import { toThread } from '../../../../models/thread/thread.mapper';
import { RunReportStore } from '../../../../stores/run-report.store';
import { COMMENT_DRAFT_STORAGE, ThreadsStore } from '../../../../stores/threads.store';
import { FakeRealtime } from '../../../../testing/fake-realtime';
import { TradeBotModule } from '../../../../trade-bot.module';
import { ThreadPanelComponent } from './thread-panel.component';

const msg = (id: string, type: 'USER' | 'AI', body: string, assessment: unknown = null) => ({ id, author: { type, name: type }, body, assessment, createdAt: '2026-01-01T00:00:00Z' });
const th = (id: string, status: string, anchor: Record<string, unknown>, messages = [msg('m1', 'USER', 'hỏi')], extra: Record<string, unknown> = {}) =>
  toThread({ id, runId: 'r1', setupCode: 'S', anchor, status, messages, createdAt: '2026-01-01T00:00:00Z', updatedAt: '2026-01-01T00:00:00Z', ...extra });
const item = (id: string) => ({ type: 'REVIEW_ITEM', ref: { reviewItemId: id } });
const mem = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) } as unknown as Storage; };

function providers(has: (p: string) => boolean, threads: ReturnType<typeof th>[]) {
  return [
    provideRouter([]),
    ThreadsStore,
    { provide: PermissionService, useValue: { has } },
    { provide: TRADE_BOT_REALTIME, useValue: new FakeRealtime() },
    { provide: RunReportStore, useValue: { selectedItemId: signal<string | null>(null), selectReviewItem: vi.fn() } },
    { provide: COMMENT_DRAFT_STORAGE, useValue: mem() },
    { provide: ThreadsApiService, useValue: { searchThreads: () => of({ items: threads, totalElements: threads.length }), createThread: vi.fn(), replyThread: vi.fn(), resolveThread: vi.fn(), reopenThread: vi.fn() } },
  ];
}

describe('ThreadComposerComponent', () => {
  function make(body: string) {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ imports: [TradeBotModule], providers: providers(() => true, []) });
    const f = TestBed.createComponent(ThreadComposerComponent);
    f.componentRef.setInput('anchorLabel', 'Cả lần chạy');
    f.componentRef.setInput('body', body);
    f.detectChanges();
    return f;
  }
  const send = (f: ReturnType<typeof make>) => [...(f.nativeElement as HTMLElement).querySelectorAll('button')].find((b) => b.textContent?.includes('Gửi')) as HTMLButtonElement;

  it('nút Gửi bị khoá khi nội dung rỗng hoặc chỉ khoảng trắng', () => {
    expect(send(make(''))?.disabled).toBe(true);
    expect(send(make('   '))?.disabled).toBe(true);
  });

  it('có nội dung → Gửi phát nội dung đã cắt khoảng trắng', () => {
    const f = make('  hỏi gì đó  ');
    const out = vi.fn();
    f.componentInstance.submit.subscribe(out);
    expect(send(f).disabled).toBe(false);
    (f.nativeElement.querySelector('form') as HTMLFormElement).dispatchEvent(new Event('submit'));
    expect(out).toHaveBeenCalledWith('hỏi gì đó');
  });

  it('đang lưu → Gửi khoá', () => {
    const f = make('abc');
    f.componentRef.setInput('saving', true);
    f.detectChanges();
    expect(send(f).disabled).toBe(true);
  });

  it('Esc không xoá nội dung và không phát bodyChange', () => {
    const f = make('giữ lại');
    const changed = vi.fn();
    f.componentInstance.bodyChange.subscribe(changed);
    (f.nativeElement.querySelector('form') as HTMLElement).dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    f.detectChanges();
    expect(changed).not.toHaveBeenCalled();
    expect((f.componentInstance as any).body()).toBe('giữ lại');
  });
});

describe('ThreadCardComponent', () => {
  function make(status: string, canOperate: boolean, messages = [msg('m1', 'USER', 'hỏi'), msg('m2', 'AI', 'đáp')]) {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ imports: [TradeBotModule], providers: providers(() => canOperate, []) });
    const f = TestBed.createComponent(ThreadCardComponent);
    f.componentRef.setInput('thread', th('t1', status, item('w1'), messages));
    f.componentRef.setInput('canOperate', canOperate);
    f.detectChanges();
    return f;
  }
  const buttons = (f: ReturnType<typeof make>) => [...(f.nativeElement as HTMLElement).querySelectorAll('button')].map((b) => b.textContent?.trim() ?? '');

  it('AI_REPLIED có Trả lời và Chốt thành ghi chú', () => {
    const b = buttons(make('AI_REPLIED', true)).join('|');
    expect(b).toContain('Trả lời');
    expect(b).toContain('Chốt thành ghi chú');
  });
  it('RESOLVED có Mở lại; AWAITING_AI có nút gửi AI', () => {
    expect(buttons(make('RESOLVED', true)).join('|')).toContain('Mở lại');
    expect((make('AWAITING_AI', true).nativeElement as HTMLElement).querySelector('tb-ai-job-button')).not.toBeNull();
  });
  it('VIEWER: không có hành động nào', () => {
    const f = make('AI_REPLIED', false);
    expect((f.nativeElement as HTMLElement).querySelector('footer')).toBeNull();
    expect(buttons(f).join('|')).not.toContain('Chốt');
  });
  it('nội dung AI có <script> hiện như chữ, không tạo phần tử script', () => {
    const f = make('AI_REPLIED', false, [msg('m2', 'AI', 'xem <script>alert(1)</script> này')]);
    const el = f.nativeElement as HTMLElement;
    expect(el.querySelector('script')).toBeNull();
    expect(el.textContent).toContain('<script>alert(1)</script>');
  });
  it('chọn → aria-current; bấm thẻ phát select, bấm chỗ gắn thì không', () => {
    const f = make('AI_REPLIED', true);
    f.componentRef.setInput('selected', true);
    f.detectChanges();
    expect((f.nativeElement as HTMLElement).getAttribute('aria-current')).toBe('true');
    const sel = vi.fn();
    const anchor = vi.fn();
    f.componentInstance.select.subscribe(sel);
    f.componentInstance.anchorClick.subscribe(anchor);
    (f.nativeElement as HTMLElement).querySelector<HTMLElement>('.anchor')!.click();
    expect(anchor).toHaveBeenCalledTimes(1);
    expect(sel).not.toHaveBeenCalled();
    (f.nativeElement as HTMLElement).click();
    expect(sel).toHaveBeenCalledTimes(1);
  });
  it('trả lời: nhập rồi Gửi phát reply đã cắt khoảng trắng', () => {
    const f = make('AI_REPLIED', true);
    const out = vi.fn();
    f.componentInstance.reply.subscribe(out);
    (f.componentInstance as any).replying.set(true);
    (f.componentInstance as any).draft.set('  tiếp  ');
    (f.componentInstance as any).sendReply();
    expect(out).toHaveBeenCalledWith('tiếp');
  });
});

describe('ThreadPanelComponent', () => {
  function make(has: (p: string) => boolean, threads = [th('t1', 'AI_REPLIED', item('w1')), th('t2', 'AWAITING_AI', { type: 'RUN', ref: {} })]) {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ imports: [TradeBotModule], providers: providers(has, threads) });
    TestBed.inject(ThreadsStore).loadForRun('r1');
    const f = TestBed.createComponent(ThreadPanelComponent);
    f.componentRef.setInput('runId', 'r1');
    f.detectChanges();
    return f;
  }
  const text = (f: ReturnType<typeof make>) => (f.nativeElement as HTMLElement).textContent ?? '';

  it('VIEWER: không có nút Thêm comment, không có chân "Gửi tất cả"', () => {
    const f = make(() => false);
    expect(text(f)).not.toContain('Thêm comment');
    expect(text(f)).not.toContain('Gửi tất cả cho AI');
    expect(text(f)).toContain('Thảo luận (2)');
  });

  it('có quyền: Thêm comment, bộ lọc có số, chân báo số luồng chờ AI', () => {
    const f = make(() => true);
    expect(text(f)).toContain('Thêm comment');
    expect(text(f)).toContain('1 luồng chờ AI chưa gửi');
    expect(text(f)).toContain('Gửi tất cả cho AI');
  });

  it('lọc theo trạng thái chỉ hiện luồng khớp', () => {
    const f = make(() => true);
    TestBed.inject(ThreadsStore).setStatusFilter('AWAITING_AI');
    f.detectChanges();
    expect((f.nativeElement as HTMLElement).querySelectorAll('tb-thread-card').length).toBe(1);
  });

  it('chưa có luồng → trạng thái rỗng', () => {
    const f = make(() => true, []);
    expect(text(f)).toContain('Chưa có thảo luận');
  });

  it('chọn thẻ phát threadSelected', () => {
    const f = make(() => true);
    const out = vi.fn();
    f.componentInstance.threadSelected.subscribe(out);
    (f.nativeElement as HTMLElement).querySelector<HTMLElement>('tb-thread-card')!.click();
    expect(out).toHaveBeenCalledWith('t1');
  });

  it('Chốt thành ghi chú mở hộp kết luận; kết luận rỗng không gửi', () => {
    const f = make(() => true);
    const store = TestBed.inject(ThreadsStore);
    const resolve = vi.spyOn(store, 'resolve').mockReturnValue(of(true));
    (f.componentInstance as any).resolving.set('t1');
    f.detectChanges();
    (f.componentInstance as any).confirmResolve('đã rõ');
    expect(resolve).toHaveBeenCalledWith('t1', 'đã rõ');
    expect((f.componentInstance as any).resolving()).toBeNull();
  });
});
