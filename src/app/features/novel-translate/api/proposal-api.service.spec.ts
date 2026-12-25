import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { environment } from '../../../../enviroment/environment';
import { envelope, setupHttp } from '../../trade-bot/testing/api-spec.helpers';
import { ProposalApiService } from './proposal-api.service';

describe('ProposalApiService', () => {
  it('sends edited values with an apply decision', () => {
    const http = setupHttp();
    const api = TestBed.inject(ProposalApiService);
    const values = {
      p1: { translated: 'nơi trú ẩn an toàn' },
      p2: { content: 'Câu ngắn và rõ.' },
    };
    const decide = api.decide.bind(api) as unknown as (
      novelId: string,
      ids: readonly string[],
      decision: 'APPLY',
      proposalValues: typeof values,
    ) => ReturnType<typeof api.decide>;

    decide('n1', ['p1', 'p2'], 'APPLY', values).subscribe();

    const request = http.expectOne(
      `${environment.apiUrl.novelTranslateUrl}/novels/n1/proposals/decide`,
    );
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({ ids: ['p1', 'p2'], decision: 'APPLY', values });
    request.flush(envelope({ done: 2, skipped: [] }));
    http.verify();
  });
});
