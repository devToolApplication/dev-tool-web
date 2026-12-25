import { TestBed } from '@angular/core/testing';
import { PermissionService } from '@core/auth/permission.service';
import { I18nService } from '@core/i18n/i18n.service';
import { ConfirmDialogService } from '@shared/ui/overlay/confirm-dialog/confirm-dialog.service';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Machine } from '../../models/machine.model';
import { MachinesStore } from '../../stores/machines.store';
import { MachinesPage } from './machines.page';
import { buildMachinesTableConfig } from './machines.vm';

const machine: Machine = {
  id: 7,
  label: 'novel-tts',
  gpuName: 'RTX 4090',
  gpuCount: 2,
  pricePerHour: 0.4,
  status: 'RUNNING',
  rawStatus: 'running',
  startedAt: null,
};

describe('MachinesPage', () => {
  const store = { load: vi.fn(), stop: vi.fn(), destroy: vi.fn() };
  const confirm = { confirm: vi.fn() };
  let canWrite = true;

  beforeEach(() => {
    vi.clearAllMocks();
    TestBed.configureTestingModule({
      providers: [
        { provide: ConfirmDialogService, useValue: confirm },
        {
          provide: I18nService,
          useValue: { t: (key: string) => `${key} {name}`, language: () => 'vi' },
        },
        { provide: PermissionService, useValue: { has: () => canWrite } },
      ],
    });
    TestBed.overrideComponent(MachinesPage, {
      set: { template: '', providers: [{ provide: MachinesStore, useValue: store }] },
    });
  });

  const create = () =>
    TestBed.createComponent(MachinesPage).componentInstance as unknown as {
      canWrite: boolean;
      canStop(row: Machine): boolean;
      onStop(row: Machine): Promise<void>;
      onDestroy(row: Machine): Promise<void>;
    };

  it('tải danh sách khi mở', () => {
    canWrite = true;
    create();
    expect(store.load).toHaveBeenCalled();
  });

  it('không có quyền ghi thì không có nút', () => {
    canWrite = false;
    expect(create().canWrite).toBe(false);
  });

  it('máy đã tắt không có nút Tắt', () => {
    const page = create();
    expect(page.canStop(machine)).toBe(true);
    expect(page.canStop({ ...machine, status: 'STOPPED' })).toBe(false);
  });

  it('rowActions ẩn nút dừng cho STOPPED và khóa toàn bộ khi đang busy', () => {
    const config = buildMachinesTableConfig(true, 7);
    const [stop, destroy] = config.rowActions ?? [];
    expect(stop?.visible?.({ ...machine, status: 'STOPPED' })).toBe(false);
    expect(stop?.disabled?.(machine)).toBe(true);
    expect(destroy?.disabled?.(machine)).toBe(true);
    expect(stop?.testId?.(machine)).toBe('tm-machine-stop-7');
    expect(destroy?.testId?.(machine)).toBe('tm-machine-destroy-7');
    expect(buildMachinesTableConfig(false).rowActions).toEqual([]);
  });

  it.each([
    ['onStop', 'stop'],
    ['onDestroy', 'destroy'],
  ] as const)('%s chỉ chạy sau khi xác nhận, hộp nêu tên máy', async (handler, action) => {
    const page = create();
    confirm.confirm.mockResolvedValueOnce(false);
    await page[handler](machine);
    expect(store[action]).not.toHaveBeenCalled();
    expect(confirm.confirm.mock.calls[0]?.[0].message).toContain('novel-tts (#7)');
    confirm.confirm.mockResolvedValueOnce(true);
    await page[handler](machine);
    expect(store[action]).toHaveBeenCalledWith(7);
  });
});
