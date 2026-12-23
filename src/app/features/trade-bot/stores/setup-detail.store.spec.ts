import { ToastService } from '@core/notifications/toast.service';
import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NotesApiService } from '../api/notes-api.service';
import { RunsApiService } from '../api/runs-api.service';
import { SetupsApiService } from '../api/setups-api.service';
import { toSetupDetail, toSetupVersion } from '../models/setup/setup.mapper';
import { SetupDetailStore } from './setup-detail.store';

describe('SetupDetailStore', () => {
  let setups: Record<string, ReturnType<typeof vi.fn>>;
  beforeEach(() => {
    setups = {
      getSetup: vi.fn().mockReturnValue(of(toSetupDetail({ code: 'S', latestVersion: 2, approvedVersion: 1 }))),
      listVersions: vi.fn().mockReturnValue(of([toSetupVersion({ version: 2 }), toSetupVersion({ version: 1, status: 'APPROVED' })])),
      getLiveVsBacktest: vi.fn().mockReturnValue(of({ signals: 3, rows: [] })),
      approveVersion: vi.fn(),
      disableSetup: vi.fn(),
      createSetup: vi.fn(),
    };
    TestBed.configureTestingModule({
      providers: [
        SetupDetailStore,
        { provide: SetupsApiService, useValue: setups },
        { provide: RunsApiService, useValue: { searchRuns: vi.fn().mockReturnValue(of({ items: [] })) } },
        { provide: NotesApiService, useValue: { listNotes: vi.fn().mockReturnValue(of([])), updateNote: vi.fn(), deleteNote: vi.fn() } },
      ],
    });
  });

  it('load gom setup, phiên bản, live-vs-backtest, ghi chú, run', () => {
    const s = TestBed.inject(SetupDetailStore);
    s.load('S');
    expect(s.setup()?.code).toBe('S');
    expect(s.versions().length).toBe(2);
    expect(s.liveVsBacktest()?.signals).toBe(3);
    expect(s.isLoading()).toBe(false);
  });

  it('thiếu live-vs-backtest không làm hỏng trang', () => {
    setups['getLiveVsBacktest'].mockReturnValue(throwError(() => new HttpErrorResponse({ status: 500 })));
    const s = TestBed.inject(SetupDetailStore);
    s.load('S');
    expect(s.error()).toBeNull();
    expect(s.liveVsBacktest()).toBeNull();
  });

  it('lỗi tải setup → error là errorMessage backend', () => {
    setups['getSetup'].mockReturnValue(throwError(() => new HttpErrorResponse({ status: 404, error: { errorCode: 'SETUP_NOT_FOUND', errorMessage: 'Không tìm thấy setup' } })));
    const s = TestBed.inject(SetupDetailStore);
    s.load('NOPE');
    expect(s.error()).toBe('Không tìm thấy setup');
  });

  it('approve lỗi 422 có violations → giữ danh sách, trả false', () => {
    setups['approveVersion'].mockReturnValue(
      throwError(() => new HttpErrorResponse({ status: 422, error: { errorCode: 'TRADE_BOT_APPROVE_REJECTED', errorMessage: 'Bị từ chối', data: { violations: [{ rule: 'OLD', message: 'Run quá 30 ngày' }] } } })),
    );
    const s = TestBed.inject(SetupDetailStore);
    s.load('S');
    let ok: boolean | null = null;
    s.approve(2, 'r', 'x').subscribe((v) => (ok = v));
    expect(ok).toBe(false);
    expect(s.violations()).toEqual([{ rule: 'OLD', message: 'Run quá 30 ngày' }]);
    expect(s.actionError()).toBe('Bị từ chối');
    expect(s.isSaving()).toBe(false);
  });

  it('approve thành công → tải lại, xoá violations', () => {
    setups['approveVersion'].mockReturnValue(of(toSetupVersion({ version: 2, status: 'APPROVED' })));
    const s = TestBed.inject(SetupDetailStore);
    s.load('S');
    s.approve(2, 'r', 'x').subscribe();
    expect(setups['getSetup']).toHaveBeenCalledTimes(2);
    expect(s.violations()).toEqual([]);
  });

  it('sửa hoặc xoá ghi chú lỗi → toast', () => {
    const s = TestBed.inject(SetupDetailStore);
    const notes = TestBed.inject(NotesApiService) as unknown as Record<string, ReturnType<typeof vi.fn>>;
    const toast = vi.spyOn(TestBed.inject(ToastService), 'error').mockImplementation(() => undefined);
    notes['updateNote'].mockReturnValue(throwError(() => new Error('x')));
    notes['deleteNote'].mockReturnValue(throwError(() => new Error('x')));
    s.load('S');
    s.updateNote('n1', 'mới');
    s.deleteNote('n1');
    expect(toast).toHaveBeenCalledTimes(2);
  });
});
