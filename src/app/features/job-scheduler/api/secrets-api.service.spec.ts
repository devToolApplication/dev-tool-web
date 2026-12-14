import { firstValueFrom } from 'rxjs';
import { describe, expect, it } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../../../enviroment/environment';
import { envelope, setupHttp } from '../../trade-bot/testing/api-spec.helpers';
import { SecretsApiService } from './secrets-api.service';

describe('SecretsApiService', () => {
  it('options gọi /secrets/options và đọc danh sách', async () => {
    const http = setupHttp();
    const api = TestBed.inject(SecretsApiService);
    const result = firstValueFrom(api.options());
    const req = http.expectOne(`${environment.apiUrl.jobSchedulerAdminUrl}/secrets/options`);
    expect(req.request.method).toBe('GET');
    req.flush(envelope({ options: [{ code: 's1', name: 'Token', type: 'PLAINTEXT' }, { bad: true }] }));
    expect(await result).toEqual([{ code: 's1', name: 'Token', type: 'PLAINTEXT' }, { code: '', name: '', type: '' }]);
  });
});
