import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { describe, expect, it } from 'vitest';
import { environment } from '../../../../enviroment/environment';
import { envelope, setupHttp } from '../../trade-bot/testing/api-spec.helpers';
import { GenreApiService } from './genre-api.service';

const root = environment.apiUrl.novelTranslateUrl;

describe('GenreApiService', () => {
  it('reads the catalog and the genres of a novel', async () => {
    const http = setupHttp();
    const api = TestBed.inject(GenreApiService);
    const list = firstValueFrom(api.list());
    http.expectOne(`${root}/genres`).flush(envelope([{ id: 'a', name: 'A' }]));
    expect(await list).toEqual([{ id: 'a', name: 'A' }]);
    const of = firstValueFrom(api.ofNovel('n1'));
    http.expectOne(`${root}/novels/n1`).flush(envelope({ id: 'n1', genreIds: ['a'] }));
    expect(await of).toEqual(['a']);
  });

  it('creates, removes and assigns genres', () => {
    const http = setupHttp();
    const api = TestBed.inject(GenreApiService);
    api.create('Mới').subscribe();
    const post = http.expectOne((r) => r.method === 'POST' && r.url === `${root}/genres`);
    expect(post.request.body).toEqual({ name: 'Mới' });
    post.flush(envelope({}));
    api.remove('a b').subscribe();
    http.expectOne((r) => r.method === 'DELETE' && r.url === `${root}/genres/a%20b`).flush(null);
    api.assign('n1', ['a'], ['b']).subscribe();
    const put = http.expectOne((r) => r.method === 'PUT' && r.url === `${root}/novels/n1/genres`);
    expect(put.request.body).toEqual({ genreIds: ['a'], baseGenreIds: ['b'] });
    put.flush(envelope({}));
    http.verify();
  });
});
