import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { describe, expect, it } from 'vitest';
import { environment } from '../../../../enviroment/environment';
import { envelope, setupHttp } from '../../trade-bot/testing/api-spec.helpers';
import { MemoryApiService } from './memory-api.service';

const base = `${environment.apiUrl.novelTranslateUrl}/novels/n1/memory-facts`;
const fact = { id: 'f1', field: 'role', value: { a: 1 }, chapter: 2, evidenceRef: 's1', status: 'CONFIRMED', humanEdited: false };

describe('MemoryApiService', () => {
  it('list() asks for a page of entities and keeps values as they are', async () => {
    const http = setupHttp();
    const result = firstValueFrom(TestBed.inject(MemoryApiService).list('n1', 1, 20, 'lâm'));
    const req = http.expectOne((r) => r.url === `${base}/entities`);
    expect(req.request.params.toString()).toContain('page=1');
    expect(req.request.params.get('size')).toBe('20');
    expect(req.request.params.get('q')).toBe('lâm');
    req.flush(envelope({ data: [{ entityId: 'e', facts: [fact] }], metadata: { totalElements: 21 } }));
    expect(await result).toEqual({ entities: [{ entityId: 'e', facts: [fact] }], totalElements: 21 });
  });

  it('update() PATCHes and remove() DELETEs a fact', () => {
    const http = setupHttp();
    const api = TestBed.inject(MemoryApiService);
    api.update('n1', 'f1', 'mới').subscribe();
    const patch = http.expectOne((r) => r.url === `${base}/f1` && r.method === 'PATCH');
    expect(patch.request.body).toEqual({ value: 'mới' });
    patch.flush(envelope({}));
    api.remove('n1', 'f1').subscribe();
    http.expectOne((r) => r.url === `${base}/f1` && r.method === 'DELETE').flush(envelope({}));
    http.verify();
  });
});
