import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { firstValueFrom, toArray } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { environment } from '../../../../enviroment/environment';
import { FileApiService } from './file-api.service';

const root = () => environment.apiUrl.fileServiceUrl;

describe('FileApiService', () => {
  let api: FileApiService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    api = TestBed.inject(FileApiService);
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());

  it('tìm file: bỏ tiêu chí rỗng và map trang', async () => {
    const result = firstValueFrom(
      api.search({ fileName: null, storageId: null, mimeType: 'audio/', page: 1, size: 10 }),
    );
    const req = http.expectOne((r) => r.url === `${root()}/admin/upload-files`);
    expect(req.request.params.toString()).toBe('mimeType=audio/&page=1&size=10');
    req.flush({
      data: {
        data: [{ id: '1', storageId: 's', fileName: 'a' }],
        metadata: { totalElements: 11, currentPage: 1, size: 10 },
      },
    });
    await expect(result).resolves.toMatchObject({
      totalElements: 11,
      page: 1,
      items: [{ name: 'a' }],
    });
  });

  it('upload gửi multipart kèm kho và báo tiến độ tới khi xong', async () => {
    const result = firstValueFrom(api.upload(new File(['x'], 'a.txt'), 'kho-1').pipe(toArray()));
    const req = http.expectOne((r) => r.url === `${root()}/upload`);
    expect(req.request.params.get('storageId')).toBe('kho-1');
    expect((req.request.body as FormData).get('metadata')).toBe('{"fileName":"a.txt"}');
    req.event({ type: 1, loaded: 1, total: 2 });
    req.flush({});
    await expect(result).resolves.toEqual([
      { percent: 50, done: false },
      { percent: 100, done: true },
    ]);
  });

  it('link công khai mã hoá id', () => {
    expect(api.publicUrl('a/b')).toBe(`${root()}/public/files/view/a%2Fb`);
  });
});
