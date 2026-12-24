import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { provideSharedTesting } from '@shared/testing/shared-test.providers';
import { FileModule } from '../../../file.module';
import type { Storage } from '../../../models/storage.model';
import { FileUploadDialogComponent } from './file-upload-dialog.component';

const storage = (patch: Partial<Storage>): Storage => ({
  id: 's',
  name: 'Kho',
  storageType: 'PINATA',
  status: 'ACTIVE',
  ...patch,
});

function textFor(storages: Storage[]): string {
  const fixture = TestBed.createComponent(FileUploadDialogComponent);
  fixture.componentRef.setInput('storages', storages);
  fixture.componentRef.setInput('open', true);
  fixture.detectChanges();
  return `${(fixture.nativeElement as HTMLElement).textContent} ${document.body.textContent}`;
}

describe('FileUploadDialogComponent', () => {
  beforeEach(() => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ imports: [FileModule], providers: [provideSharedTesting()] });
    document.body.innerHTML = '';
  });

  it('không có kho mặc định đang bật thì yêu cầu chọn kho', () => {
    const text = textFor([
      storage({ defaultActive: true, status: 'INACTIVE' }),
      storage({ id: 'b' }),
    ]);
    expect(text).toContain('Chưa có kho mặc định');
  });

  it('có kho mặc định thì không cảnh báo', () => {
    expect(textFor([storage({ defaultActive: true })])).not.toContain('Chưa có kho mặc định');
  });
});
