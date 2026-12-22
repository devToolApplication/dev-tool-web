import { firstValueFrom } from 'rxjs';
import { describe, expect, it } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../../../enviroment/environment';
import { envelope, setupHttp } from '../../trade-bot/testing/api-spec.helpers';
import { GlossaryApiService } from './glossary-api.service';

const base = (novelId: string) => `${environment.apiUrl.novelTranslateUrl}/novels/${novelId}/glossary`;

describe('GlossaryApiService', () => {
  it('list() GETs the glossary for a novel and maps rows', async () => {
    const http = setupHttp();
    const api = TestBed.inject(GlossaryApiService);
    const result = firstValueFrom(api.list('n1'));
    const req = http.expectOne((r) => r.url === base('n1'));
    req.flush(envelope([{ id: 'g1', original: '张三', translated: 'Zhang San', status: 'PROPOSED' }]));
    expect(await result).toEqual([{ id: 'g1', original: '张三', translated: 'Zhang San', aliases: [], type: 'term', status: 'PROPOSED' }]);
    http.verify();
  });

  it('update() PUTs the new translated value', async () => {
    const http = setupHttp();
    const api = TestBed.inject(GlossaryApiService);
    const result = firstValueFrom(api.update('n1', 'g1', { translated: 'Zhang San', aliases: ['x'] }));
    const req = http.expectOne((r) => r.url === `${base('n1')}/g1` && r.method === 'PUT');
    expect(req.request.body).toEqual({ translated: 'Zhang San', aliases: ['x'] });
    req.flush(envelope({ id: 'g1', original: '张三', translated: 'Zhang San', status: 'PROPOSED' }));
    expect(await result).toEqual({ id: 'g1', original: '张三', translated: 'Zhang San', aliases: [], type: 'term', status: 'PROPOSED' });
    http.verify();
  });

  it('approve() POSTs the approve action', async () => {
    const http = setupHttp();
    const api = TestBed.inject(GlossaryApiService);
    const result = firstValueFrom(api.approve('n1', 'g1'));
    const req = http.expectOne((r) => r.url === `${base('n1')}/g1/actions/approve` && r.method === 'POST');
    req.flush(envelope({ id: 'g1', original: '张三', translated: 'Zhang San', status: 'APPROVED' }));
    expect(await result).toEqual({ id: 'g1', original: '张三', translated: 'Zhang San', aliases: [], type: 'term', status: 'APPROVED' });
    http.verify();
  });

  it('create() POSTs and remove() DELETEs a term', () => {
    const http = setupHttp();
    const api = TestBed.inject(GlossaryApiService);
    const body = { original: 'a', translated: 'b', aliases: ['c'] };
    api.create('n1', body).subscribe();
    const post = http.expectOne((r) => r.url === base('n1') && r.method === 'POST');
    expect(post.request.body).toEqual(body);
    post.flush(envelope({}));
    api.remove('n1', 'g1').subscribe();
    http.expectOne((r) => r.url === `${base('n1')}/g1` && r.method === 'DELETE').flush(envelope({}));
    http.verify();
  });
});
