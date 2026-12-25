import { TestBed } from '@angular/core/testing';
import { I18nService } from '@core/i18n/i18n.service';
import { ConfirmDialogService } from '@shared/ui/overlay/confirm-dialog/confirm-dialog.service';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Secret } from '../../models/secret.model';
import { SecretsStore } from '../../stores/secrets.store';
import { SecretsPage } from './secrets.page';

const secret: Secret = { id: 'k1', name: 'API key', category: 'PINATA', code: 'API_KEY', status: 'ACTIVE' };

describe('SecretsPage', () => {
  const store = { load: vi.fn(), remove: vi.fn() };
  const confirm = { confirm: vi.fn() };

  beforeEach(() => {
    vi.clearAllMocks();
    TestBed.configureTestingModule({
      providers: [
        { provide: I18nService, useValue: { t: (key: string) => key, language: () => 'vi' } },
        { provide: ConfirmDialogService, useValue: confirm },
      ],
    });
    TestBed.overrideComponent(SecretsPage, {
      set: { template: '', providers: [{ provide: SecretsStore, useValue: store }] },
    });
  });

  it('confirms secret deletion before calling remove', async () => {
    confirm.confirm.mockResolvedValueOnce(false);
    const page = TestBed.createComponent(SecretsPage).componentInstance as unknown as {
      onDelete(value: Secret): Promise<void>;
    };
    await page.onDelete(secret);
    expect(confirm.confirm).toHaveBeenCalledOnce();
    expect(store.remove).not.toHaveBeenCalled();
    confirm.confirm.mockResolvedValueOnce(true);
    await page.onDelete(secret);
    expect(store.remove).toHaveBeenCalledWith('k1');
  });
});
