import { TestBed } from '@angular/core/testing';
import { PermissionService } from '@core/auth/permission.service';
import { I18nService } from '@core/i18n/i18n.service';
import { ConfirmDialogService } from '@shared/ui/overlay/confirm-dialog/confirm-dialog.service';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { TtsProfile } from '../../models/tts-profile.model';
import { TtsProfilesStore } from '../../stores/tts-profiles.store';
import { aTtsProfile } from '../../testing/tts-profile.fixtures';
import { TtsProfilesPage } from './tts-profiles.page';
import { buildTtsProfilesTableConfig } from './tts-profiles.vm';

describe('TtsProfilesPage', () => {
  const store = { load: vi.fn(), remove: vi.fn() };
  const confirm = { confirm: vi.fn() };
  let canWrite = true;

  beforeEach(() => {
    vi.clearAllMocks();
    canWrite = true;
    TestBed.configureTestingModule({
      providers: [
        { provide: ConfirmDialogService, useValue: confirm },
        { provide: I18nService, useValue: { t: (key: string) => `${key} {name}`, language: () => 'vi' } },
        { provide: PermissionService, useValue: { has: () => canWrite } },
      ],
    });
    TestBed.overrideComponent(TtsProfilesPage, {
      set: { template: '', providers: [{ provide: TtsProfilesStore, useValue: store }] },
    });
  });

  const create = () =>
    TestBed.createComponent(TtsProfilesPage).componentInstance as unknown as {
      editing(): TtsProfile | null | undefined;
      openAdd(): void;
      openEdit(row: TtsProfile): void;
      onSaved(): void;
      onDelete(row: TtsProfile): Promise<void>;
    };

  it('tải danh sách khi mở; mở và đóng form', () => {
    const page = create();
    expect(store.load).toHaveBeenCalledTimes(1);
    expect(page.editing()).toBeUndefined();
    page.openAdd();
    expect(page.editing()).toBeNull();
    page.openEdit(aTtsProfile());
    expect(page.editing()).toEqual(aTtsProfile());
    page.onSaved();
    expect(page.editing()).toBeUndefined();
    expect(store.load).toHaveBeenCalledTimes(2);
  });

  it('xoá chỉ sau khi xác nhận, hộp nêu tên cấu hình', async () => {
    const page = create();
    confirm.confirm.mockResolvedValueOnce(false);
    await page.onDelete(aTtsProfile());
    expect(store.remove).not.toHaveBeenCalled();
    expect(confirm.confirm.mock.calls[0]?.[0].message).toContain('VieNeu v3');
    confirm.confirm.mockResolvedValueOnce(true);
    await page.onDelete(aTtsProfile());
    expect(store.remove).toHaveBeenCalledWith('vieneu-v3');
  });

  it('giữ đúng test ID của edit/delete và ẩn actions thiếu quyền', () => {
    const config = buildTtsProfilesTableConfig(true);
    const profile = aTtsProfile();
    expect(config.rowActions?.map((action) => action.testId?.(profile))).toEqual([
      `tm-tts-edit-${profile.llmType}`,
      `tm-tts-delete-${profile.llmType}`,
    ]);
    expect(buildTtsProfilesTableConfig(false).rowActions).toEqual([]);
  });
});
