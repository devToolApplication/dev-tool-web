import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ThreadsApiService } from './threads-api.service';
import { environment } from '../../../../enviroment/environment';

const url = `${environment.apiUrl.tradeBotUrl}/threads`;
const thread = (id: string, ageDays: number) => ({ id, runId: 'r', setupCode: 's', anchor: { type: 'RUN', ref: 'r', params: {} }, status: 'RESOLVED', messages: [], updatedAt: new Date(Date.now() - ageDays * 86_400_000).toISOString() });

describe('ThreadsApiService', () => {
  let api: ThreadsApiService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    api = TestBed.inject(ThreadsApiService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('gửi days cho BE và giữ nguyên danh sách BE trả', () => {
    let ids: string[] = [];
    api.searchThreads({ days: 7, page: 0, size: 20 } as never).subscribe((p) => (ids = p.items.map((t) => t.id)));
    const req = http.expectOne((r) => r.url === url);
    expect(req.request.params.get('days')).toBe('7');
    req.flush({ status: 200, data: { data: [thread('new', 1), thread('old', 30)], metadata: { currentPage: 0, size: 20, totalElements: 2, totalPages: 1 } } });
    expect(ids).toEqual(['new', 'old']);
  });

  it('số đếm lấy từ /threads/counts và đổi sang khoá trạng thái', () => {
    let counts: unknown;
    api.getThreadCounts({ setupCode: 'S1', runId: null, days: null }).subscribe((c) => (counts = c));
    const req = http.expectOne((r) => r.url === `${url}/counts`);
    expect(req.request.params.get('setupCode')).toBe('S1');
    expect(req.request.params.has('days')).toBe(false);
    req.flush({ status: 200, data: { awaitingAi: 3, aiReplied: 2, resolved: 1 } });
    expect(counts).toEqual({ AWAITING_AI: 3, AI_REPLIED: 2, RESOLVED: 1 });
  });
});
