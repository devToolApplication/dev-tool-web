import { TestBed } from '@angular/core/testing';
import { PermissionService } from '@core/auth/permission.service';
import { I18nService } from '@core/i18n/i18n.service';
import { ToastService } from '@core/notifications/toast.service';
import { ConfirmDialogService } from '@shared/ui/overlay/confirm-dialog/confirm-dialog.service';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SecretApiService } from '../../api/secret-api.service';
import type { Storage } from '../../models/storage.model';
import { StoragesStore } from '../../stores/storages.store';
import { StoragesPage } from './storages.page';

const storage: Storage = {
  id: 's1',
  name: 'Main',
  description: null,
  storageType: 'PINATA',
  defaultActive: false,
  status: 'ACTIVE',
  apiDomain: null,
  apiPath: null,
  metadata: [],
};

describe('StoragesPage', () => {
  const store = { load: vi.fn(), remove: vi.fn() };
  const confirm = { confirm: vi.fn() };

  beforeEach(() => {
    vi.clearAllMocks();
    TestBed.configureTestingModule({
      providers: [
        { provide: PermissionService, useValue: { has: () => false } },
        { provide: I18nService, useValue: { t: (key: string) => key, language: () => 'vi' } },
        { provide: ConfirmDialogService, useValue: confirm },
        { provide: SecretApiService, useValue: { search: vi.fn() } },
        { provide: ToastService, useValue: { error: vi.fn() } },
      ],
    });
    TestBed.overrideComponent(StoragesPage, {
      set: { template: '', providers: [{ provide: StoragesStore, useValue: store }] },
    });
  });

  it('confirms storage deletion before calling remove', async () => {
    confirm.confirm.mockResolvedValueOnce(false);
    const page = TestBed.createComponent(StoragesPage).componentInstance as unknown as {
      onDelete(value: Storage): Promise<void>;
    };
    await page.onDelete(storage);
    expect(confirm.confirm).toHaveBeenCalledOnce();
    expect(store.remove).not.toHaveBeenCalled();
    confirm.confirm.mockResolvedValueOnce(true);
    await page.onDelete(storage);
    expect(store.remove).toHaveBeenCalledWith('s1');
  });
});
