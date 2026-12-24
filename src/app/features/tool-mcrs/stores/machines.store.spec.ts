import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { I18nService } from '@core/i18n/i18n.service';
import { ToastService } from '@core/notifications/toast.service';
import { Subject, of, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MachinesApiService } from '../api/machines-api.service';
import type { Machine, MachineStatus } from '../models/machine.model';
import { TtsProfilesApiService } from '../api/tts-profiles-api.service';
import { MachinesStore } from './machines.store';

const machine = (id: number, status: MachineStatus, pricePerHour: number): Machine => ({
  id,
  label: null,
  gpuName: 'RTX 4090',
  gpuCount: 1,
  pricePerHour,
  status,
  rawStatus: null,
  startedAt: null,
});
const httpError = (errorCode: string) =>
  new HttpErrorResponse({ status: 502, error: { errorCode, errorMessage: 'raw' } });

describe('MachinesStore', () => {
  let api: Record<'list' | 'stop' | 'destroy', ReturnType<typeof vi.fn>>;
  let toast: Record<'success' | 'error', ReturnType<typeof vi.fn>>;
  let rentals: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    api = {
      list: vi.fn(() =>
        of([machine(1, 'RUNNING', 0.5), machine(2, 'STARTING', 0.25), machine(3, 'STOPPED', 9)]),
      ),
      stop: vi.fn(() => of(undefined)),
      destroy: vi.fn(() => of(undefined)),
    };
    toast = { success: vi.fn(), error: vi.fn() };
    rentals = vi.fn(() => of([]));
    TestBed.configureTestingModule({
      providers: [
        MachinesStore,
        { provide: MachinesApiService, useValue: api },
        { provide: TtsProfilesApiService, useValue: { rentals } },
        { provide: ToastService, useValue: toast },
        { provide: I18nService, useValue: { t: (key: string) => key } },
      ],
    });
  });

  it('load: tổng giá chỉ tính máy đang chạy và đang khởi động', () => {
    const store = TestBed.inject(MachinesStore);
    store.load();
    expect(store.machines()).toHaveLength(3);
    expect(store.hourlyTotal()).toBeCloseTo(0.75);
    expect(store.loading()).toBe(false);
  });

  it.each([
    ['TOOL_13', 'toolMcrs.machines.error.notConfigured'],
    ['TOOL_14', 'toolMcrs.machines.error.provider'],
    ['OTHER', 'raw'],
  ])('load lỗi %s', (code, message) => {
    api.list.mockReturnValue(throwError(() => httpError(code)));
    const store = TestBed.inject(MachinesStore);
    store.load();
    expect(store.machines()).toEqual([]);
    expect(store.error()).toBe(message);
  });

  it.each(['stop', 'destroy'] as const)('%s xong thì toast và tải lại', async (action) => {
    const store = TestBed.inject(MachinesStore);
    await expect(store[action](1)).resolves.toBe(true);
    expect(api[action]).toHaveBeenCalledWith(1);
    expect(toast.success).toHaveBeenCalled();
    expect(api.list).toHaveBeenCalledTimes(1);
    expect(store.busyId()).toBeNull();
  });

  it('lệnh lỗi vẫn tải lại để thấy trạng thái thật', async () => {
    api.destroy.mockReturnValue(throwError(() => httpError('TOOL_15')));
    const store = TestBed.inject(MachinesStore);
    await expect(store.destroy(1)).resolves.toBe(false);
    expect(toast.error).toHaveBeenCalledWith('toolMcrs.machines.error.gone');
    expect(api.list).toHaveBeenCalledTimes(1);
  });

  it('đang chạy lệnh thì không gửi lệnh thứ hai', async () => {
    const pending = new Subject<void>();
    api.stop.mockReturnValue(pending);
    const store = TestBed.inject(MachinesStore);
    const first = store.stop(1);
    await expect(store.destroy(2)).resolves.toBe(false);
    expect(api.destroy).not.toHaveBeenCalled();
    expect(store.busyId()).toBe(1);
    pending.next();
    pending.complete();
    await expect(first).resolves.toBe(true);
  });

  const rental = (patch: object) => ({
    id: 'r', llmType: 'vieneu-v3', status: 'READY', instanceId: 1, reason: null,
    createdAt: '2026-12-24T01:00:00Z', readyAt: null, ...patch,
  });

  it('rentalByMachine: lượt thuê mới nhất của từng máy', () => {
    rentals.mockReturnValue(
      of([
        rental({ id: 'cu', status: 'RELEASED', createdAt: '2026-12-23T01:00:00Z' }),
        rental({ id: 'moi' }),
        rental({ id: 'chua-co-may', instanceId: null }),
      ]),
    );
    const store = TestBed.inject(MachinesStore);
    store.load();
    expect([...store.rentalByMachine().keys()]).toEqual([1]);
    expect(store.rentalByMachine().get(1)?.id).toBe('moi');
  });

  it('không đọc được lượt thuê thì vẫn có danh sách máy và báo lỗi', () => {
    rentals.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 500 })));
    const store = TestBed.inject(MachinesStore);
    store.load();
    expect(store.machines()).toHaveLength(3);
    expect(store.rentalByMachine().size).toBe(0);
    expect(toast.error).toHaveBeenCalledWith('toolMcrs.machines.error.rentals');
  });
});
