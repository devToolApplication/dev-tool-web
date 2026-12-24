import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { provideSharedTesting } from '@shared/testing/shared-test.providers';
import { FileModule } from '../../../file.module';
import type { Storage } from '../../../models/storage.model';
import { StorageFormDrawerComponent } from './storage-form-drawer.component';

const storage: Storage = {
  id: '1',
  name: 'Pinata',
  storageType: 'PINATA',
  status: 'ACTIVE',
  apiDomain: 'x',
  apiPath: 'y',
  metadata: [
    { key: 'API_KEY', type: 'SECRET', value: 'secret-id-123' },
    { key: 'SECRET_API_KEY', type: 'RAW_TEXT', hasValue: true },
    { key: 'AUTH', type: 'BASIC_AUTH', config: { username: 'u' } },
  ],
};

function open(inputs: Record<string, unknown>) {
  const fixture = TestBed.createComponent(StorageFormDrawerComponent);
  for (const [key, value] of Object.entries(inputs)) fixture.componentRef.setInput(key, value);
  fixture.detectChanges();
  return fixture.nativeElement as HTMLElement;
}
const page = (host: HTMLElement) => `${host.textContent} ${document.body.textContent}`;

describe('StorageFormDrawerComponent', () => {
  beforeEach(() => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ imports: [FileModule], providers: [provideSharedTesting()] });
  });

  it('người xem không thấy id secret', () => {
    const host = open({ storage, readOnly: true, secrets: null });
    expect(page(host)).toContain('Secret đã chọn');
    const values = Array.from(document.querySelectorAll('input')).map((input) => input.value);
    expect(values).not.toContain('secret-id-123');
  });

  it('dòng key đã có giá trị nhắc để trống để giữ; BASIC_AUTH có ô nhập', () => {
    const host = open({ storage, secrets: [] });
    expect(page(host)).toContain('Để trống để giữ giá trị cũ');
    expect(page(host)).toContain('Tên đăng nhập');
  });
});
