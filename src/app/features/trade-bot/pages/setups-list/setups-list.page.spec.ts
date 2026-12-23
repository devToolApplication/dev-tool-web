import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, convertToParamMap, provideRouter } from '@angular/router';
import { BehaviorSubject, of, throwError } from 'rxjs';
import { HttpErrorResponse } from '@angular/common/http';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PermissionService } from '@core/auth/permission.service';
import { TRADE_BOT_REALTIME } from '../../../../core/integrations/stomp/realtime-client';
import { SetupsApiService } from '../../api/setups-api.service';
import { toSetupRow } from '../../models/setup/setup.mapper';
import { FakeRealtime } from '../../testing/fake-realtime';
import { TradeBotModule } from '../../trade-bot.module';
import { SetupsListPage, criteriaFromQuery } from './setups-list.page';

const COUNTS = { approved: 1, total: 1, latestPass: 0, live30Signals: 0, live30R: 0, awaitingAiThreads: 0 };
const page = (rows: Record<string, unknown>[]) => ({
  items: rows.map(toSetupRow), page: 0, size: 10, totalElements: rows.length, totalPages: 1,
});
const rowA = { code: 'SELL_A', side: 'SELL', status: 'APPROVED', approvedVersion: 5, latestVersion: 6, latestRun: { runId: 'run_1', status: 'DONE', pass: false, failedChecks: [{ name: 'maxDrawdownPct', threshold: 20, actual: 24.3 }] } };

describe('SetupsListPage', () => {
  let api: { searchSetups: ReturnType<typeof vi.fn>; getSetupCounts: ReturnType<typeof vi.fn> };
  let query$: BehaviorSubject<ReturnType<typeof convertToParamMap>>;
  let fixture: ComponentFixture<SetupsListPage>;

  function create(): HTMLElement {
    fixture = TestBed.createComponent(SetupsListPage);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  beforeEach(() => {
    api = { searchSetups: vi.fn().mockReturnValue(of(page([rowA]))), getSetupCounts: vi.fn().mockReturnValue(of(COUNTS)) };
    query$ = new BehaviorSubject(convertToParamMap({}));
    TestBed.configureTestingModule({
      imports: [TradeBotModule],
      providers: [
        provideRouter([]),
        { provide: SetupsApiService, useValue: api },
        { provide: PermissionService, useValue: { has: () => true } },
        { provide: TRADE_BOT_REALTIME, useValue: new FakeRealtime() },
        { provide: ActivatedRoute, useValue: { queryParamMap: query$.asObservable(), snapshot: {} } },
      ],
    });
  });

  it('query ?status=APPROVED&page=1 → store nhận đúng criteria', () => {
    query$.next(convertToParamMap({ status: 'APPROVED', page: '1' }));
    create();
    expect(api.searchSetups).toHaveBeenCalledWith(expect.objectContaining({ status: 'APPROVED', page: 1, size: 10 }));
  });

  it('có nút Tạo thủ công khi có quyền ghi và bấm thì điều hướng setups/new', () => {
    const el = create();
    const nav = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    (el.querySelector('[data-action="create-manual"] button') as HTMLButtonElement).click();
    expect(nav).toHaveBeenCalledWith('/trade-bot/setups/new');
  });

  it('không hiện nút Tạo thủ công khi thiếu quyền ghi', () => {
    TestBed.overrideProvider(PermissionService, { useValue: { has: () => false } });
    const el = create();
    expect(el.querySelector('[data-action="create-manual"]')).toBeNull();
  });

  it('criteriaFromQuery bỏ giá trị không hợp lệ', () => {
    const c = criteriaFromQuery(new URLSearchParams('status=WTF&side=X&page=-3&awaitingAi=nope'));
    expect(c).toMatchObject({ status: null, side: null, page: 0, awaitingAi: null });
  });

  it('hiện mã setup (link tới chi tiết) và link riêng tới báo cáo run', () => {
    const el = create();
    const links = Array.from(el.querySelectorAll('a')).map((a) => a.getAttribute('href'));
    expect(links).toContain('/trade-bot/setups/SELL_A');
    expect(links).toContain('/trade-bot/runs/run_1');
    expect(el.textContent).toContain('KHÔNG ĐẠT');
  });

  it('bấm vùng trống của dòng → điều hướng chi tiết; bấm link không gọi rowClick', async () => {
    const el = create();
    const nav = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    (el.querySelector('a[href="/trade-bot/runs/run_1"]') as HTMLElement).dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
    // routerLink tự điều hướng (UrlTree), rowClick của trang (chuỗi tới chi tiết setup) không được gọi.
    expect(nav).not.toHaveBeenCalledWith('/trade-bot/setups/SELL_A');
    nav.mockClear();
    const row = el.querySelector('.tbl__body .tbl__row') as HTMLElement | null;
    row?.click();
    expect(row).not.toBeNull();
    expect(nav).toHaveBeenCalledWith('/trade-bot/setups/SELL_A');
  });

  it('awaitingAiThreads=0 → không có nút AI trả lời', () => {
    const el = create();
    expect(el.querySelector('tb-ai-job-button')).toBeNull();
  });

  it('awaitingAiThreads>0 → nút AI trả lời kèm số', () => {
    api.getSetupCounts.mockReturnValue(of({ ...COUNTS, awaitingAiThreads: 3 }));
    const el = create();
    expect(el.querySelector('tb-ai-job-button')).not.toBeNull();
    expect(el.textContent).toContain('(3)');
  });

  it('trạng thái rỗng không lọc → empty-state; lỗi → hiện errorMessage backend', () => {
    api.searchSetups.mockReturnValue(of(page([])));
    api.getSetupCounts.mockReturnValue(of(null));
    expect(create().querySelector('app-empty-state')).not.toBeNull();
  });

  it('lỗi tải → app-table hiện lỗi backend', () => {
    api.searchSetups.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 500, error: { errorCode: 'X', errorMessage: 'Dịch vụ lỗi' } })));
    expect(create().textContent).toContain('Dịch vụ lỗi');
  });
});
