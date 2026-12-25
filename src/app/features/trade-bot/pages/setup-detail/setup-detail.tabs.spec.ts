import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PermissionService } from '@core/auth/permission.service';
import { TRADE_BOT_REALTIME } from '../../../../core/integrations/stomp/realtime-client';
import { NotesApiService } from '../../api/notes-api.service';
import { RunsApiService } from '../../api/runs-api.service';
import { SetupsApiService } from '../../api/setups-api.service';
import { toRun } from '../../models/run/run.mapper';
import { formatDateTime } from '../../../../shared/utils/date-time';
import { toSetupDetail, toSetupVersion } from '../../models/setup/setup.mapper';
import { SetupDetailStore } from '../../stores/setup-detail.store';
import { FakeRealtime } from '../../testing/fake-realtime';
import { TradeBotModule } from '../../trade-bot.module';
import { SetupConfigTabComponent } from './tabs/config-tab.component';
import { SetupNotesTabComponent } from './tabs/notes-tab.component';
import { SetupOverviewTabComponent } from './tabs/overview-tab.component';
import { SetupRunsTabComponent } from './tabs/runs-tab.component';

const NOTES = [
  { id: 'n1', setupCode: 'S', conclusion: 'của tôi', mine: true, createdAt: '2026-12-01T00:00:00Z', sourceThreadId: null },
  { id: 'n2', setupCode: 'S', conclusion: 'của người khác', mine: false, createdAt: '2026-12-02T00:00:00Z', sourceThreadId: null },
];

function configure(canWrite: boolean) {
  const api = {
    getSetup: () => of(toSetupDetail({ code: 'S', status: 'APPROVED', latestVersion: 2, approvedVersion: 1, spec: { a: 1 } })),
    listVersions: () => of([toSetupVersion({ version: 2 }), toSetupVersion({ version: 1, status: 'APPROVED', approvedRunId: 'r1' })]),
    getLiveVsBacktest: () => of(null),
    getVersion: vi.fn((_code: string, v: number) => of({ spec: { v } })),
    validateSetup: vi.fn(() => of([])),
  };
  TestBed.configureTestingModule({
    imports: [TradeBotModule],
    providers: [
      provideRouter([]),
      { provide: PermissionService, useValue: { has: () => canWrite } },
      { provide: TRADE_BOT_REALTIME, useValue: new FakeRealtime() },
      { provide: SetupsApiService, useValue: api },
      { provide: RunsApiService, useValue: { searchRuns: () => of({ items: [toRun({ runId: 'r1', status: 'DONE', mode: 'WALK_FORWARD', version: 1, summary: { cagrPct: 12, maxDrawdownPct: 10, profitableInstrumentsPct: 70, totalTrades: 5 } })] }) } },
      { provide: NotesApiService, useValue: { listNotes: () => of(NOTES), updateNote: vi.fn(), deleteNote: vi.fn() } },
      SetupDetailStore,
    ],
  });
  const store = TestBed.inject(SetupDetailStore);
  store.load('S');
  return { api, store };
}

describe('SetupRunsTabComponent', () => {
  beforeEach(() => TestBed.resetTestingModule());

  it('chọn đủ hai run mới phát compareRuns theo thứ tự đã chọn', () => {
    configure(true);
    const f = TestBed.createComponent(SetupRunsTabComponent);
    f.detectChanges();
    const tab = f.componentInstance as any;
    const emitted: unknown[] = [];
    f.componentInstance.compareRuns.subscribe((v) => emitted.push(v));
    tab.selectedKeys.set(['r1']);
    tab.onCompare();
    expect(emitted).toEqual([]);
    tab.selectedKeys.set(['r1', 'r2']);
    tab.onCompare();
    expect(emitted).toEqual([['r1', 'r2']]);
  });
});

describe('SetupNotesTabComponent', () => {
  beforeEach(() => TestBed.resetTestingModule());

  it('người có quyền ghi sửa được mọi ghi chú; không có quyền chỉ sửa ghi chú của mình', () => {
    configure(false);
    const f = TestBed.createComponent(SetupNotesTabComponent);
    f.detectChanges();
    const tab = f.componentInstance as any;
    expect(tab.canEditNote({ mine: true })).toBe(true);
    expect(tab.canEditNote({ mine: false })).toBe(false);
  });

  it('có quyền ghi: sửa được ghi chú của người khác', () => {
    configure(true);
    const f = TestBed.createComponent(SetupNotesTabComponent);
    f.detectChanges();
    expect((f.componentInstance as any).canEditNote({ mine: false })).toBe(true);
  });

  it('saveNote bỏ qua nội dung rỗng và luôn thoát chế độ sửa', () => {
    const { store } = configure(true);
    const update = vi.spyOn(store, 'updateNote').mockImplementation(() => undefined);
    const f = TestBed.createComponent(SetupNotesTabComponent);
    f.detectChanges();
    const tab = f.componentInstance as any;
    tab.startEditNote('n1', 'cũ');
    tab.editNoteText.set('   ');
    tab.saveNote();
    expect(update).not.toHaveBeenCalled();
    expect(tab.editNoteId()).toBeNull();
    tab.startEditNote('n1', 'cũ');
    tab.editNoteText.set(' mới ');
    tab.saveNote();
    expect(update).toHaveBeenCalledWith('n1', 'mới');
  });

  it('ghi chú hiển thị ngày giờ theo chuẩn', () => {
    configure(true);
    const f = TestBed.createComponent(SetupNotesTabComponent);
    f.detectChanges();
    expect((f.nativeElement as HTMLElement).textContent).toContain(formatDateTime(NOTES[0]!.createdAt));
  });
});

describe('SetupOverviewTabComponent', () => {
  beforeEach(() => TestBed.resetTestingModule());

  it('hiện bốn chỉ số trong một stat strip', () => {
    configure(true);
    const f = TestBed.createComponent(SetupOverviewTabComponent);
    f.detectChanges();
    expect(f.nativeElement.querySelectorAll('app-stat-strip .stat')).toHaveLength(4);
  });
});

describe('SetupConfigTabComponent', () => {
  beforeEach(() => TestBed.resetTestingModule());

  function create(initialDiff: boolean) {
    const ctx = configure(true);
    const f = TestBed.createComponent(SetupConfigTabComponent);
    f.componentRef.setInput('code', 'S');
    f.componentRef.setInput('initialDiff', initialDiff);
    f.detectChanges();
    return { ...ctx, f, tab: f.componentInstance as any };
  }

  it('initialDiff: bật so sánh phiên bản đang duyệt (v1) với bản mới nhất (v2) và tải cả hai spec', () => {
    const { api, tab } = create(true);
    expect(tab.diffMode()).toBe(true);
    expect(tab.configVersion()).toBe(1);
    expect(tab.compareVersion()).toBe(2);
    expect(api.getVersion).toHaveBeenCalledWith('S', 1);
    expect(api.getVersion).toHaveBeenCalledWith('S', 2);
  });

  it('không initialDiff: mặc định chọn phiên bản mới nhất để hiển thị, chưa gọi getVersion', () => {
    const { api, tab } = create(false);
    expect(tab.diffMode()).toBe(false);
    expect(tab.selectedVersion()).toBe(2);
    expect(api.getVersion).not.toHaveBeenCalled();
  });

  it('pickVersion bỏ giá trị không phải số; spec đã tải thì không gọi lại', () => {
    const { api, tab } = create(false);
    tab.pickVersion('abc');
    expect(tab.configVersion()).toBeNull();
    tab.pickVersion('2');
    tab.pickVersion(2);
    expect(api.getVersion).toHaveBeenCalledTimes(1);
  });

  it('onToggleDiff bật rồi tắt chế độ so sánh', () => {
    const { tab } = create(false);
    tab.onToggleDiff();
    expect(tab.diffMode()).toBe(true);
    tab.onToggleDiff();
    expect(tab.diffMode()).toBe(false);
  });
});
