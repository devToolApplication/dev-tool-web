import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { describe, expect, it } from 'vitest';
import { environment } from '../../../../enviroment/environment';
import { envelope, setupHttp } from '../../trade-bot/testing/api-spec.helpers';
import { PublicationApiService } from './publication-api.service';

const novel = `${environment.apiUrl.novelTranslateUrl}/novels/n%201`;

describe('PublicationApiService', () => {
  it('reads the publication of a novel and publishes it', async () => {
    const http = setupHttp();
    const api = TestBed.inject(PublicationApiService);
    const view = firstValueFrom(api.get('n 1'));
    http
      .expectOne(`${novel}/publication`)
      .flush(envelope({ rightsStatus: 'UNKNOWN', readerAvailable: true }));
    expect((await view).publication).toBeNull();

    const result = firstValueFrom(api.publish('n 1'));
    const post = http.expectOne((r) => r.method === 'POST' && r.url === `${novel}/publish`);
    post.flush(envelope({ slug: 'a', chapterCount: 1, sent: 1, remaining: 0 }));
    expect((await result).sent).toBe(1);
    http.verify();
  });

  it('saves the details and takes the story off the web, both answering without data', async () => {
    const http = setupHttp();
    const api = TestBed.inject(PublicationApiService);
    const request = {
      title: 'A',
      author: 'B',
      summary: '',
      status: 'ONGOING' as const,
      coverColor: '#000000',
    };
    const saved = firstValueFrom(api.save('n 1', request));
    const put = http.expectOne((r) => r.method === 'PUT' && r.url === `${novel}/publication`);
    expect(put.request.body).toEqual(request);
    put.flush({ status: 200 });
    await expect(saved).resolves.toBeUndefined();

    const gone = firstValueFrom(api.unpublish('n 1'));
    http
      .expectOne((r) => r.method === 'DELETE' && r.url === `${novel}/publish`)
      .flush({ status: 200 });
    await expect(gone).resolves.toBeUndefined();
    http.verify();
  });
});
