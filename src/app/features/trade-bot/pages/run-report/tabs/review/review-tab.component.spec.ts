import { TestBed } from '@angular/core/testing';
import { NOTIFICATION_SOCKET } from '@core/integrations/notification-socket/notification-socket';
import { fakeNotificationSocket } from '../../../../testing/fake-notification-socket';
import { ActivatedRoute, Router, convertToParamMap, provideRouter } from '@angular/router';
import { BehaviorSubject, of } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { PermissionService } from '@core/auth/permission.service';
import { LINE_CHART_ADAPTER_FACTORY } from '@shared/ui/patterns/line-chart/line-chart.component';
import { TRADE_BOT_REALTIME } from '../../../../../../core/integrations/stomp/realtime-client';
import { ReviewsApiService } from '../../../../api/reviews-api.service';
import { RunsApiService } from '../../../../api/runs-api.service';
import { ThreadsApiService } from '../../../../api/threads-api.service';
import { toReview } from '../../../../models/review/review.mapper';
import { toRun } from '../../../../models/run/run.mapper';
import { FakeRealtime } from '../../../../testing/fake-realtime';
import { TradeBotModule } from '../../../../trade-bot.module';
import { RunReportPage } from '../../run-report.page';
import { ReviewTabComponent } from './review-tab.component';

const mk = (id: string, change = 'UNCHANGED', previousText: string | null = null) => ({ id, text: `ý ${id}`, evidence: [], change, previousText });
const review = (version: number, triggered: string[] = []) =>
  toReview({ id: `rv${version}`, version, createdAt: new Date().toISOString(), summary: 'Tóm tắt', sections: { strengths: [mk('i1')], weaknesses: [mk('i2', 'EDITED', 'cũ'), mk('i3', 'NEW')] }, triggeredByThreadIds: triggered });

const noopChart = { setSeries() {}, setCompact() {}, applyPalette() {}, destroy() {} };
const providers = () => [
  provideRouter([]),
  { provide: PermissionService, useValue: { has: () => true } },
  { provide: TRADE_BOT_REALTIME, useValue: new FakeRealtime() },
  { provide: NOTIFICATION_SOCKET, useValue: fakeNotificationSocket() },
  { provide: LINE_CHART_ADAPTER_FACTORY, useValue: () => noopChart },
];

describe('ReviewTabComponent', () => {
  function make(inputs: Record<string, unknown>) {
    TestBed.configureTestingModule({ imports: [TradeBotModule], providers: providers() });
    const f = TestBed.createComponent(ReviewTabComponent);
    f.componentRef.setInput('runId', 'r1');
    for (const [k, v] of Object.entries(inputs)) f.componentRef.setInput(k, v);
    f.detectChanges();
    return f;
  }
  const text = (f: ReturnType<typeof make>) => (f.nativeElement as HTMLElement).textContent ?? '';

  it('bản có triggeredByThreadIds → banner role=status với số đếm', () => {
    const f = make({ reviews: [review(1), review(2, ['t1'])], review: review(2, ['t1']) });
    const banner = (f.nativeElement as HTMLElement).querySelector('[role="status"]');
    expect(banner?.textContent).toContain('1 ý mới');
    expect(banner?.textContent).toContain('1 ý đã sửa');
  });

  it('bản không có triggeredByThreadIds → không banner', () => {
    const f = make({ reviews: [review(1)], review: review(1) });
    expect((f.nativeElement as HTMLElement).querySelector('tb-review-update-banner')).toBeNull();
  });

  it('ý EDITED hiện "Bản trước" gạch ngang; có nhãn thay đổi', () => {
    const f = make({ reviews: [review(2)], review: review(2) });
    expect((f.nativeElement as HTMLElement).querySelector('del')?.textContent).toContain('cũ');
    expect(text(f)).toContain('Đã sửa');
    expect(text(f)).toContain('Mới');
  });

  it('ý đang chọn có aria-current và lớp is-selected; bấm ý phát itemSelect', () => {
    const f = make({ reviews: [review(2)], review: review(2), selectedItemId: 'i2' });
    const el = f.nativeElement as HTMLElement;
    expect(el.querySelectorAll('tb-review-item[aria-current="true"]').length).toBe(1);
    const picked = vi.fn();
    f.componentInstance.itemSelect.subscribe(picked);
    (el.querySelectorAll('tb-review-item')[0] as HTMLElement).click();
    expect(picked).toHaveBeenCalledWith('i1');
  });

  it('nút Comment trên ý phát comment đúng id và không chọn ý', () => {
    const f = make({ reviews: [review(2)], review: review(2) });
    const c = vi.fn();
    const s = vi.fn();
    f.componentInstance.comment.subscribe(c);
    f.componentInstance.itemSelect.subscribe(s);
    const btn = [...(f.nativeElement as HTMLElement).querySelectorAll('tb-review-item')[1].querySelectorAll('button')].find((b) => b.textContent?.includes('Comment'))!;
    btn.click();
    expect(c).toHaveBeenCalledWith('i2');
    expect(s).not.toHaveBeenCalled();
  });

  it('phím J/K/C/Esc phát sự kiện; gõ trong textarea thì bỏ qua', () => {
    const f = make({ reviews: [review(2)], review: review(2), selectedItemId: 'i2' });
    const next = vi.fn(); const prev = vi.fn(); const comment = vi.fn(); const clear = vi.fn();
    f.componentInstance.next.subscribe(next); f.componentInstance.prev.subscribe(prev);
    f.componentInstance.comment.subscribe(comment); f.componentInstance.clear.subscribe(clear);
    const press = (key: string, target: Element = document.body) => target.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
    press('j'); press('k'); press('c'); press('Escape');
    expect([next, prev, clear].every((m) => m.mock.calls.length === 1)).toBe(true);
    expect(comment).toHaveBeenCalledWith('i2');
    const ta = document.createElement('textarea');
    document.body.appendChild(ta);
    press('j', ta);
    expect(next).toHaveBeenCalledTimes(1);
    ta.remove();
  });

  it('phím C khi chưa chọn ý → không phát comment', () => {
    const f = make({ reviews: [review(2)], review: review(2) });
    const comment = vi.fn();
    f.componentInstance.comment.subscribe(comment);
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'c', bubbles: true }));
    expect(comment).not.toHaveBeenCalled();
  });

  it('chưa có review: trạng thái rỗng và nút AI; không có phím tắt', () => {
    const f = make({ reviews: [], review: null });
    expect(text(f)).toContain('Chưa có review');
    expect(text(f)).toContain('Review AI');
    const next = vi.fn();
    f.componentInstance.next.subscribe(next);
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'j', bubbles: true }));
    expect(next).not.toHaveBeenCalled();
  });

  it('lỗi tải review → hiện lỗi', () => {
    const f = make({ error: 'Không tải được' });
    expect(text(f)).toContain('Không tải được');
  });
});

describe('RunReportPage ?item= sync', () => {
  function make(query: Record<string, string>) {
    const q = new BehaviorSubject(convertToParamMap(query));
    TestBed.configureTestingModule({
      imports: [TradeBotModule],
      providers: [
        ...providers(),
        { provide: ActivatedRoute, useValue: { paramMap: of(convertToParamMap({ runId: 'r1' })), queryParamMap: q, snapshot: { queryParamMap: q.value } } },
        { provide: RunsApiService, useValue: { getRun: () => of(toRun({ runId: 'r1', setupCode: 'S', status: 'DONE', mode: 'WALK_FORWARD' })), getLossAnalysis: () => of(null) } },
        { provide: ThreadsApiService, useValue: { searchThreads: () => of({ items: [], totalElements: 0 }) } },
        { provide: ReviewsApiService, useValue: { listReviews: () => of([review(1)]) } },
      ],
    });
    const nav = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const f = TestBed.createComponent(RunReportPage);
    f.detectChanges();
    return { f, nav, q };
  }

  it('?item=i2 chọn ý i2 khi mở trang', () => {
    const { f } = make({ item: 'i2' });
    f.detectChanges();
    expect((f.componentInstance as any).store.selectedItemId()).toBe('i2');
  });

  it('chọn ý → ghi ?item= vào URL (merge, thay lịch sử)', () => {
    const { f, nav } = make({});
    (f.componentInstance as any).pickItem('i3');
    expect(nav).toHaveBeenCalledWith([], expect.objectContaining({ queryParams: { item: 'i3' }, queryParamsHandling: 'merge', replaceUrl: true }));
  });

  it('Comment trên một ý → mở composer gắn đúng ý và chọn ý đó', () => {
    const { f, nav } = make({});
    (f.componentInstance as any).commentItem('i2');
    const threads = (f.componentInstance as any).threads;
    expect(threads.composer().open).toBe(true);
    expect(threads.composer().anchor).toMatchObject({ type: 'REVIEW_ITEM', ref: { reviewItemId: 'i2' } });
    expect(threads.composer().anchor.ref.reviewId).toBeTruthy();
    expect((f.componentInstance as any).store.selectedItemId()).toBe('i2');
    expect(nav).toHaveBeenCalled();
  });

  it('bấm chỗ gắn là ý review → chuyển về tab Review và chọn ý', () => {
    const { f, nav } = make({ tab: 'loss' });
    (f.componentInstance as any).onAnchorClick({ type: 'REVIEW_ITEM', ref: { reviewItemId: 'i3' } });
    expect((f.componentInstance as any).store.selectedItemId()).toBe('i3');
    expect(nav).toHaveBeenCalledWith([], expect.objectContaining({ queryParams: { tab: 'review' } }));
  });

  it('bấm chỗ gắn là lệnh → mở tab lệnh với tham số trade', () => {
    const { f, nav } = make({});
    (f.componentInstance as any).onAnchorClick({ type: 'TRADE', ref: { instrumentId: 'ETHUSDT', tradeNo: 217 } });
    expect(nav).toHaveBeenCalledWith([], expect.objectContaining({ queryParams: expect.objectContaining({ tab: 'trades', trade: 'ETHUSDT:217' }) }));
  });
});

describe('ReviewTabComponent: run chưa xong', () => {
  it('run lỗi → không mời Review AI', () => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ imports: [TradeBotModule], providers: [...providers()] });
    const f = TestBed.createComponent(ReviewTabComponent);
    f.componentRef.setInput('runId', 'r1');
    f.componentRef.setInput('canReview', false);
    f.detectChanges();
    const el = f.nativeElement as HTMLElement;
    expect(el.querySelector('tb-ai-job-button')).toBeNull();
    expect(el.textContent).toContain('chỉ review được run đã chạy xong');
  });
});
