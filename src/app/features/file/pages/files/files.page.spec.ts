import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { PermissionService } from '@core/auth/permission.service';
import { I18nService } from '@core/i18n/i18n.service';
import { ToastService } from '@core/notifications/toast.service';
import { ConfirmDialogService } from '@shared/ui/overlay/confirm-dialog/confirm-dialog.service';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { FileApiService } from '../../api/file-api.service';
import { StorageApiService } from '../../api/storage-api.service';
import { FilesStore } from '../../stores/files.store';
import { FilesPage } from './files.page';

describe('FilesPage', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        { provide: PermissionService, useValue: { has: () => false } },
        { provide: I18nService, useValue: { t: (key: string) => key, language: () => 'vi' } },
        { provide: ToastService, useValue: { success: vi.fn(), error: vi.fn() } },
        { provide: ConfirmDialogService, useValue: { confirm: vi.fn() } },
        { provide: FileApiService, useValue: { publicUrl: vi.fn(), download: vi.fn() } },
        { provide: StorageApiService, useValue: { search: () => of({ items: [] }) } },
      ],
    });
    TestBed.overrideComponent(FilesPage, {
      set: { template: '', providers: [{ provide: FilesStore, useValue: { load: vi.fn() } }] },
    });
  });

  it('keeps copy and download actions without FILE_WRITE', () => {
    const page = TestBed.createComponent(FilesPage).componentInstance as unknown as {
      config(): { rowActions?: readonly { id: string }[] };
    };
    expect(page.config().rowActions?.map((action) => action.id)).toEqual(['copy', 'download']);
  });
});
