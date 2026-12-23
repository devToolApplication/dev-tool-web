import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { describe, expect, it } from 'vitest';
import { environment } from '../../../../enviroment/environment';
import { ApiEnvelopeError } from '@core/http/error-message';
import { AiJobsApiService } from './ai-jobs-api.service';
import { NotesApiService } from './notes-api.service';
import { ReviewsApiService } from './reviews-api.service';
import { RunsApiService } from './runs-api.service';
import { SetupsApiService } from './setups-api.service';
import { ThreadsApiService } from './threads-api.service';

const base = environment.apiUrl.tradeBotUrl;

function setup() {
  TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
  return TestBed.inject(HttpTestingController);
}
const env = (data: unknown) => ({ traceId: 't', path: '/', status: 200, data });

describe('SetupsApiService', () => {
  it('searchSetups: GET /setups/summary với query', async () => {
    const http = setup();
    const p = firstValueFrom(TestBed.inject(SetupsApiService).searchSetups({ status: 'APPROVED', page: 1, size: 10 }));
    const req = http.expectOne((r) => r.url === `${base}/setups/summary`);
    expect(req.request.method).toBe('GET');
    expect(req.request.params.get('status')).toBe('APPROVED');
    expect(req.request.params.get('page')).toBe('1');
    req.flush(env({ data: [{ code: 'A', side: 'BUY', status: 'APPROVED', latestVersion: 2 }], metadata: { totalElements: 1, totalPages: 1, size: 10, currentPage: 1 } }));
    const page = await p;
    expect(page.items[0].code).toBe('A');
    expect(page.items[0].latestRun).toBeNull();
    expect(page.page).toBe(1);
  });

  it('getSetupCounts: GET /setups/summary/counts', async () => {
    const http = setup();
    const p = firstValueFrom(TestBed.inject(SetupsApiService).getSetupCounts());
    http.expectOne(`${base}/setups/summary/counts`).flush(env({ total: 9, approved: 4, latestPass: 2, live30Signals: 16, live30R: 2.5, awaitingAiThreads: 3 }));
    expect(await p).toEqual({ total: 9, approved: 4, latestPass: 2, live30Signals: 16, live30R: 2.5, awaitingAiThreads: 3 });
  });

  it('approveVersion: POST /setups/{code}/versions/{v}/approve, body không có approvedBy', () => {
    const http = setup();
    TestBed.inject(SetupsApiService).approveVersion('S', 6, { runId: 'r', reason: 'x' }).subscribe();
    const req = http.expectOne(`${base}/setups/S/versions/6/approve`);
    expect(req.request.method).toBe('POST');
    expect(Object.keys(req.request.body)).toEqual(['runId', 'reason']);
    expect(JSON.stringify(req.request.body)).not.toContain('approvedBy');
    req.flush(env({ version: 6, status: 'APPROVED' }));
  });

  it('lỗi 400 TRADE_BOT_RULE_VALIDATION_FAILED đi lên nguyên vẹn', async () => {
    const http = setup();
    const p = firstValueFrom(TestBed.inject(SetupsApiService).getSetup('X')).catch((e) => e);
    http.expectOne(`${base}/setups/X`).flush({ errorCode: 'TRADE_BOT_RULE_VALIDATION_FAILED', errorMessage: 'sai', data: { errors: [{ field: 'entry.rule' }] } });
    const err = await p;
    expect(err).toBeInstanceOf(ApiEnvelopeError);
    expect(err.errorCode).toBe('TRADE_BOT_RULE_VALIDATION_FAILED');
    expect(err.data.errors[0].field).toBe('entry.rule');
  });

  it('listVersions: GET /setups/{code}/versions', async () => {
    const http = setup();
    const p = firstValueFrom(TestBed.inject(SetupsApiService).listVersions('S'));
    http.expectOne(`${base}/setups/S/versions`).flush(env([{ version: 2, status: 'DRAFT' }]));
    expect((await p)[0].liveParams).toBeNull();
  });

  it('disableSetup: POST /setups/{code}/disable', () => {
    const http = setup();
    TestBed.inject(SetupsApiService).disableSetup('S', { reason: 'r' }).subscribe();
    const req = http.expectOne(`${base}/setups/S/disable`);
    expect(req.request.method).toBe('POST');
    req.flush(env({}));
  });
});

describe('checkSetup / checkRule', () => {
  it('checkSetup: POST /setups/validate, body = spec, trả warmupBars và facts', async () => {
    const http = setup();
    const p = firstValueFrom(TestBed.inject(SetupsApiService).checkSetup({ code: 'A' }));
    const req = http.expectOne(`${base}/setups/validate`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ code: 'A' });
    req.flush(env({ valid: true, warmupBars: 120, facts: ['atr'] }));
    expect(await p).toEqual({ warmupBars: 120, facts: ['atr'] });
  });

  it('checkSetup: 400 đi lên nguyên vẹn để store đọc errors', async () => {
    const http = setup();
    const p = firstValueFrom(TestBed.inject(SetupsApiService).checkSetup({})).catch((e: { status: number }) => e.status);
    http.expectOne(`${base}/setups/validate`).flush({ data: { errors: [{ field: 'rule', message: 'x' }] } }, { status: 400, statusText: 'Bad' });
    expect(await p).toBe(400);
  });
});

describe('RunsApiService', () => {
  it('searchTrades kẹp size tối đa 500', () => {
    const http = setup();
    TestBed.inject(RunsApiService).searchTrades('run_1', { exitReason: 'SL', year: 2024, page: 0, size: 600 }).subscribe();
    const req = http.expectOne((r) => r.url === `${base}/runs/run_1/trades`);
    expect(req.request.urlWithParams).toBe(`${base}/runs/run_1/trades?exitReason=SL&year=2024&page=0&size=500`);
    req.flush(env({ data: [], metadata: {} }));
  });

  it('getRun bóc envelope', async () => {
    const http = setup();
    const p = firstValueFrom(TestBed.inject(RunsApiService).getRun('r1'));
    http.expectOne(`${base}/runs/r1`).flush(env({ runId: 'r1', status: 'RUNNING' }));
    expect((await p).status).toBe('RUNNING');
  });

  it('createReport: POST /runs/{id}/report', async () => {
    const http = setup();
    const p = firstValueFrom(TestBed.inject(RunsApiService).createReport('r1'));
    http.expectOne(`${base}/runs/r1/report`).flush(env({ reportId: 'rep' }));
    expect((await p).reportId).toBe('rep');
  });

  it('getReportHtml: GET /reports/{id}.html qua HttpClient (kèm token), trả về chuỗi', async () => {
    const http = setup();
    const p = firstValueFrom(TestBed.inject(RunsApiService).getReportHtml('rep'));
    const req = http.expectOne(`${base}/reports/rep.html`);
    expect(req.request.responseType).toBe('text');
    req.flush('<html>ok</html>');
    expect(await p).toBe('<html>ok</html>');
  });
});

describe('Reviews/Threads/Notes/AiJobs', () => {
  it('listReviews: mới nhất trước', async () => {
    const http = setup();
    const p = firstValueFrom(TestBed.inject(ReviewsApiService).listReviews('r1'));
    http.expectOne(`${base}/runs/r1/reviews`).flush(env([{ id: 'a', version: 1 }, { id: 'b', version: 2 }]));
    expect((await p).map((r) => r.version)).toEqual([2, 1]);
  });

  it('createThread không gửi tác giả', () => {
    const http = setup();
    TestBed.inject(ThreadsApiService).createThread({ runId: 'r', anchor: { type: 'RUN', ref: {} }, body: 'hi' }).subscribe();
    const req = http.expectOne(`${base}/threads`);
    expect(JSON.stringify(req.request.body)).not.toMatch(/author|createdBy/);
    req.flush(env({ id: 't' }));
  });

  it('resolveThread / reopenThread / replyThread', () => {
    const http = setup();
    const s = TestBed.inject(ThreadsApiService);
    s.resolveThread('t', 'kq').subscribe();
    s.reopenThread('t').subscribe();
    s.replyThread('t', 'b').subscribe();
    http.expectOne(`${base}/threads/t/resolve`).flush(env({ id: 't' }));
    http.expectOne(`${base}/threads/t/reopen`).flush(env({ id: 't' }));
    http.expectOne(`${base}/threads/t/messages`).flush(env({ id: 't' }));
  });

  it('notes: PATCH và DELETE', () => {
    const http = setup();
    const s = TestBed.inject(NotesApiService);
    s.updateNote('S', 'n', 'x').subscribe();
    s.deleteNote('S', 'n').subscribe();
    const patch = http.expectOne((r) => r.method === 'PATCH');
    expect(patch.request.url).toBe(`${base}/setups/S/notes/n`);
    patch.flush(env({ id: 'n' }));
    http.expectOne((r) => r.method === 'DELETE').flush(env({}));
  });

  it('createJob: POST /ai-jobs; 409 mang data.jobId', async () => {
    const http = setup();
    const p = firstValueFrom(TestBed.inject(AiJobsApiService).createJob({ type: 'REVIEW_RUN', target: { runId: 'r' } })).catch((e) => e);
    http.expectOne(`${base}/ai-jobs`).flush({ errorCode: 'AI_JOB_ALREADY_RUNNING', data: { jobId: 'aij_1' } }, { status: 409, statusText: 'Conflict' });
    const err = await p;
    expect(err.status).toBe(409);
    expect(err.error.data.jobId).toBe('aij_1');
  });
});
