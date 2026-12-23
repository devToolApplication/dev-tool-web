import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, convertToParamMap, provideRouter } from '@angular/router';
import { TRADE_BOT_ROUTES } from '../../trade-bot.constants';
import { BehaviorSubject, of } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PermissionService } from '@core/auth/permission.service';
import { ConfirmDialogService } from '@shared/ui/overlay/confirm-dialog/confirm-dialog.service';
import { TRADE_BOT_REALTIME } from '../../../../core/integrations/stomp/realtime-client';
import { NotesApiService } from '../../api/notes-api.service';
import { RunsApiService } from '../../api/runs-api.service';
import { SetupsApiService } from '../../api/setups-api.service';
import { toSetupDetail, toSetupVersion } from '../../models/setup/setup.mapper';
import { toRun } from '../../models/run/run.mapper';
import { FakeRealtime } from '../../testing/fake-realtime';
import { TradeBotModule } from '../../trade-bot.module';
import { ApproveSetupDialog } from './dialogs/approve-setup.dialog';
import { JsonConfigEditorComponent, VALIDATE_DEBOUNCE_MS, checkJsonSyntax } from '../../components/setup/json-config-editor/json-config-editor.component';
import { SetupDetailPage } from './setup-detail.page';

describe('checkJsonSyntax', () => {
  it('hợp lệ → null; sai → dòng/cột', () => {
    expect(checkJsonSyntax('{"a":1}')).toBeNull();
    const e = checkJsonSyntax('{\n  "a": 1,\n  "b": \n}');
    expect(e).not.toBeNull();
    expect(e!.line).toBeGreaterThanOrEqual(3);
  });
});

function providers(has: (p: string) => boolean = () => true) {
  return [
    provideRouter([]),
    { provide: PermissionService, useValue: { has } },
    { provide: TRADE_BOT_REALTIME, useValue: new FakeRealtime() },
  ];
}

describe('JsonConfigEditorComponent', () => {
  let fixture: ComponentFixture<JsonConfigEditorComponent>;
  beforeEach(() => {
    vi.useFakeTimers();
    TestBed.configureTestingModule({ imports: [TradeBotModule], providers: providers() });
  });
  afterEach(() => vi.useRealTimers());

  function create(validate: (s: unknown) => any = () => of([])) {
    fixture = TestBed.createComponent(JsonConfigEditorComponent);
    fixture.componentRef.setInput('value', { entry: { rule: 'a' } });
    fixture.componentRef.setInput('validate', validate);
    fixture.detectChanges();
    return fixture.componentInstance as any;
  }

  it('JSON sai cú pháp → báo lỗi tại dòng và không cho lưu', () => {
    const c = create();
    c.onText('{\n "a": ,\n}');
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toMatch(/\d+:\d+/);
    expect(c.canSave()).toBe(false);
  });

  it('kiểm nghiệp vụ debounce 800ms; lỗi field entry.rule được liệt kê và chặn lưu', () => {
    const validate = vi.fn().mockReturnValue(of([{ field: 'entry.rule', message: 'Rule không tồn tại' }]));
    const c = create(validate);
    c.onText('{"entry":{"rule":"BAD"}}');
    vi.advanceTimersByTime(VALIDATE_DEBOUNCE_MS - 1);
    expect(validate).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    fixture.detectChanges();
    expect(validate).toHaveBeenCalledWith({ entry: { rule: 'BAD' } });
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('entry.rule');
    expect(c.canSave()).toBe(false);
  });

  it('hợp lệ → save phát spec đã parse; dirtyChange true khi sửa', () => {
    const c = create();
    const saved: unknown[] = [];
    const dirty: boolean[] = [];
    fixture.componentInstance.save.subscribe((s: unknown) => saved.push(s));
    fixture.componentInstance.dirtyChange.subscribe((d: boolean) => dirty.push(d));
    c.onText('{"entry":{"rule":"b"}}');
    vi.advanceTimersByTime(VALIDATE_DEBOUNCE_MS);
    fixture.detectChanges();
    expect(c.canSave()).toBe(true);
    c.submit();
    expect(saved).toEqual([{ entry: { rule: 'b' } }]);
    expect(dirty).toContain(true);
  });
});

describe('ApproveSetupDialog', () => {
  it('lọc run: QUICK hoặc cũ 31 ngày không có trong danh sách', () => {
    TestBed.configureTestingModule({ imports: [TradeBotModule], providers: providers() });
    const f = TestBed.createComponent(ApproveSetupDialog);
    const now = Date.now();
    f.componentRef.setInput('version', 6);
    f.componentRef.setInput('runs', [
      toRun({ runId: 'ok', mode: 'WALK_FORWARD', status: 'DONE', pass: true, version: 6, finishedAt: new Date(now).toISOString() }),
      toRun({ runId: 'quick', mode: 'QUICK', status: 'DONE', pass: true, version: 6, finishedAt: new Date(now).toISOString() }),
      toRun({ runId: 'old', mode: 'WALK_FORWARD', status: 'DONE', pass: true, version: 6, finishedAt: new Date(now - 31 * 86_400_000).toISOString() }),
    ]);
    f.detectChanges();
    expect((f.componentInstance as any).eligible().map((r: { runId: string }) => r.runId)).toEqual(['ok']);
  });

  it('lý do bắt buộc mới được duyệt', () => {
    TestBed.configureTestingModule({ imports: [TradeBotModule], providers: providers() });
    const f = TestBed.createComponent(ApproveSetupDialog);
    f.componentRef.setInput('version', 6);
    f.componentRef.setInput('runs', [toRun({ runId: 'ok', mode: 'WALK_FORWARD', status: 'DONE', pass: true, version: 6, finishedAt: new Date().toISOString() })]);
    f.detectChanges();
    const c = f.componentInstance as any;
    const out: unknown[] = [];
    c.confirm.subscribe((v: unknown) => out.push(v));
    c.submit();
    expect(out).toEqual([]);
    c.reason.set('  đạt  ');
    c.submit();
    expect(out).toEqual([{ runId: 'ok', reason: 'đạt' }]);
  });
});

describe('SetupDetailPage', () => {
  function setup(has: (p: string) => boolean, detail: Record<string, unknown> = { status: 'APPROVED', approvedVersion: 1 }) {
    const params = new BehaviorSubject(convertToParamMap({ code: 'S' }));
    const query = new BehaviorSubject(convertToParamMap({}));
    TestBed.configureTestingModule({
      imports: [TradeBotModule],
      providers: [
        ...providers(has),
        { provide: ActivatedRoute, useValue: { paramMap: params, queryParamMap: query, snapshot: {} } },
        {
          provide: SetupsApiService,
          useValue: {
            getSetup: () => of(toSetupDetail({ code: 'S', latestVersion: 2, ...detail })),
            listVersions: () => of([toSetupVersion({ version: 2 }), toSetupVersion({ version: 1, status: 'APPROVED' })]),
            getLiveVsBacktest: () => of({ signals: 3, rows: [] }),
            getVersion: () => of({ spec: {} }),
          },
        },
        { provide: RunsApiService, useValue: { searchRuns: () => of({ items: [] }) } },
        { provide: NotesApiService, useValue: { listNotes: () => of([]) } },
        { provide: ConfirmDialogService, useValue: { confirm: vi.fn().mockResolvedValue(true) } },
      ],
    });
    const f = TestBed.createComponent(SetupDetailPage);
    f.detectChanges();
    return f;
  }

  it('VIEWER: không có nút Duyệt/Tắt', () => {
    const f = setup(() => false);
    const text = (f.nativeElement as HTMLElement).textContent ?? '';
    expect(text).not.toContain('Duyệt phiên bản');
    expect(text).not.toContain('Tắt setup');
    expect(text).toContain('Đang duyệt');
  });

  it('có quyền ghi: hiện cả hai nút', () => {
    const f = setup(() => true);
    const text = (f.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Duyệt phiên bản');
    expect(text).toContain('Tắt setup');
  });

  it('chưa có bản nào được duyệt → không có nút Tắt setup', () => {
    const f = setup(() => true, { status: 'DRAFT', approvedVersion: null });
    const text = (f.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Duyệt phiên bản');
    expect(text).not.toContain('Tắt setup');
  });

  it('rời trang khi còn thay đổi chưa lưu → hỏi xác nhận', async () => {
    const f = setup(() => true);
    const page = f.componentInstance as any;
    expect(page.hasUnsavedChanges()).toBe(false);
    page.onDirty(true);
    expect(page.hasUnsavedChanges()).toBe(true);
    await expect(page.confirmLeave()).resolves.toBe(true);
  });

  it('có quyền ghi: nút Nhân bản mở trang tạo với from=code@phiênBảnMới', () => {
    const f = setup(() => true);
    const nav = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const btn = (f.nativeElement as HTMLElement).querySelector('[data-action="clone"] button') as HTMLButtonElement;
    btn.click();
    expect(nav).toHaveBeenCalledWith([TRADE_BOT_ROUTES.setupNew], { queryParams: { from: 'S@2' } });
  });

  it('VIEWER: không có nút Nhân bản', () => {
    const f = setup(() => false);
    expect((f.nativeElement as HTMLElement).querySelector('[data-action="clone"]')).toBeNull();
  });
});
