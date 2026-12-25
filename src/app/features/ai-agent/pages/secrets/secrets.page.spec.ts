import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { I18nService } from '@core/i18n/i18n.service';
import { ConfirmDialogService } from '@shared/ui/overlay/confirm-dialog/confirm-dialog.service';
import { SecretsStore } from '../../stores/secrets.store';
import { SecretsPage } from './secrets.page';

describe('SecretsPage', () => {
  const store = { load: vi.fn(), remove: vi.fn(), setEnabled: vi.fn(), rows: () => [], loading: () => false, error: () => null, page: () => ({ page: 0, size: 10, totalElements: 0 }) };
  const confirm = { confirm: vi.fn() };
  let page: SecretsPage;

  beforeEach(() => {
    vi.clearAllMocks();
    TestBed.configureTestingModule({
      declarations: [SecretsPage],
      providers: [
        { provide: SecretsStore, useValue: store },
        { provide: ConfirmDialogService, useValue: confirm },
        { provide: I18nService, useValue: { t: (key: string) => key === 'aiAgent.secrets.deleteWarningOther' ? 'Service khác có thể đang dùng secret {name}.' : key } },
      ],
    }).overrideComponent(SecretsPage, { set: { template: '' } });
    page = TestBed.createComponent(SecretsPage).componentInstance;
  });

  it('tắt và xoá cần xác nhận; huỷ không gọi API', async () => {
    const row = { id: 'secret-1', category: 'KEYCLOAK', code: 'service', name: 'Service', enabled: true };
    confirm.confirm.mockResolvedValue(false);
    await page['onToggle'](row);
    await page['onDelete'](row);
    expect(store.setEnabled).not.toHaveBeenCalled();
    expect(store.remove).not.toHaveBeenCalled();
    expect(confirm.confirm).toHaveBeenCalledTimes(2);
  });

  it('xoá loại khác GOOGLE_TTS cảnh báo service khác đang dùng', async () => {
    confirm.confirm.mockResolvedValue(false);
    await page['onDelete']({ id: '2', category: 'KEYCLOAK', code: 'service', name: 'Service', enabled: true });
    expect(confirm.confirm.mock.calls[0][0].message).toContain('Service khác có thể đang dùng secret');
  });

  it('không phải TTS hiển thị dấu gạch ngang', () => {
    expect(page['ttsUsage']({ id: '2', category: 'KEYCLOAK', code: 'service', name: 'Service', enabled: true })).toBe('—');
  });
});
