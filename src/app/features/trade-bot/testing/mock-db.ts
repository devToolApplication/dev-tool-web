import { Injectable } from '@angular/core';
import { Subject } from 'rxjs';
import type { MockHandler, MockRequest, MockResult } from './mock-handler';
import * as fx from './fixtures';
import { beAiJob, beLossAnalysis, beNote, beThread, beTrade, mockAnchor } from './wire';
import { targetKey } from '../models/ai-job/ai-job-target';
import type { AiJobType } from '../models/status';

type Rec = Record<string, any>;

export const JOB_RUNNING_AFTER_MS = 1000;
export const JOB_DONE_AFTER_MS = 4000;

const LIMITS: Record<string, Rec> = {
  REVIEW_RUN: { apiCalls: 60, backtests: 0 },
  REPLY_THREADS: { apiCalls: 80, backtests: 0 },
  COMPARE_RUNS: { apiCalls: 60, backtests: 0 },
  DRAFT_RULE: { apiCalls: 40, backtests: 0 },
  EXPLORE_IDEA: { apiCalls: 300, backtests: 20 },
};

export function page(items: Rec[], q: MockRequest['query'], extra: Rec = {}): Rec {
  const size = Math.max(1, Number(q.get('size') ?? 10));
  const current = Math.max(0, Number(q.get('page') ?? 0));
  return {
    data: items.slice(current * size, current * size + size),
    metadata: { totalPages: Math.ceil(items.length / size), totalElements: items.length, size, currentPage: current },
    ...extra,
  };
}

export const targetKeyOf = (type: string, target: Rec): string => targetKey(type as AiJobType, target);

/** CSDL mock trong bộ nhớ, đúng hợp đồng API đợt 1. Tắt `tradeBotMock` là BE thật thay thế, không đổi code gọi. */
/** Dạng BE của một lệnh (`TradeResponse`): `n`, `entry`, `exit`, `stopLoss`, `takeProfit`, `entryTime`, `exitTime`. */
@Injectable({ providedIn: 'root' })
export class MockDb {
  private readonly rows: Rec[] = fx.setupRows();
  private readonly threadList: Rec[] = fx.threads();
  private readonly noteList: Rec[] = fx.notes('SELL_RES_REJECT');
  private readonly jobList: Rec[] = fx.mockAiJobs();
  private readonly tradesByRun = new Map<string, Rec[]>();
  private seq = 100;
  /** Cặp run đã có nhận xét so sánh của AI (`runA|runB`). */
  readonly comparisons = new Set<string>();

  /** Sự kiện job cho `MockRealtimeClient` (topic `/topic/ai-jobs` và `/topic/ai-jobs.{id}`). */
  readonly jobEvents$ = new Subject<Rec>();
  /** Lời gọi mới của job đang chạy (topic `/topic/ai-jobs.{id}` phát cả sự kiện job lẫn lời gọi). */
  readonly callEvents$ = new Subject<Rec>();
  private readonly liveCalls = new Map<string, Rec[]>();

  private trades(runId: string): Rec[] {
    let t = this.tradesByRun.get(runId);
    if (!t) this.tradesByRun.set(runId, (t = fx.buildTrades(runId)));
    return t;
  }

  private pushCall(job: Rec, seq: number): void {
    if (job['status'] !== 'RUNNING') return;
    const call: Rec = { jobId: job['id'], seq, at: fx.iso(0), method: 'GET', path: seq === 1 ? '/v1/runs/run_8f2' : '/v1/runs/run_8f2/loss-analysis', status: 200, elapsedMs: 90 + seq * 20, summary: 'OK', rejected: null };
    const list = this.liveCalls.get(job['id']) ?? [];
    list.push(call);
    this.liveCalls.set(job['id'], list);
    this.callEvents$.next(call);
  }

  private publish(job: Rec): void {
    this.jobEvents$.next({ ...job });
  }

  private startJob(type: string, target: Rec, note: string | null): Rec {
    const targetKey = targetKeyOf(type, target);
    const id = `aij_${++this.seq}`;
    const job: Rec = {
      id, type, target, targetKey, note, status: 'QUEUED', limits: LIMITS[type] ?? LIMITS['REVIEW_RUN'], usage: { apiCalls: 0, backtests: 0 },
      lastStep: null, resultLinks: [], errorCode: null, errorMessage: null, createdBy: { name: 'lamld' }, createdAt: fx.iso(0), startedAt: null, finishedAt: null,
    };
    this.jobList.unshift(job);
    setTimeout(() => {
      if (job['status'] !== 'QUEUED') return;
      job['status'] = 'RUNNING';
      job['startedAt'] = fx.iso(0);
      job['lastStep'] = 'GET /v1/runs';
      job['usage'] = { apiCalls: 9, backtests: 0 };
      this.publish(job);
      [0, 1].forEach((i) => setTimeout(() => this.pushCall(job, i + 1), 300 * (i + 1)));
    }, JOB_RUNNING_AFTER_MS);
    setTimeout(() => {
      if (job['status'] !== 'RUNNING') return;
      job['status'] = 'SUCCEEDED';
      job['finishedAt'] = fx.iso(0);
      job['usage'] = { apiCalls: 41, backtests: 0 };
      job['resultLinks'] = [type === 'REVIEW_RUN' ? { kind: 'REVIEW', ref: 'rev_2' } : type === 'COMPARE_RUNS' ? { kind: 'COMPARISON', ref: `${target['runA']}|${target['runB']}` } : type === 'EXPLORE_IDEA' ? { kind: 'EXPERIMENT', ref: `exp_ai_${job['id'].toString().slice(-4)}` } : type === 'DRAFT_RULE' ? { kind: 'RULE_DRAFT', ref: `AI_DRAFT_${job['id'].toString().slice(-4).toUpperCase()}` } : { kind: 'THREAD', ref: 'thr_2' }];
      if (type === 'COMPARE_RUNS') this.comparisons.add(`${target['runA']}|${target['runB']}`);
      if (type === 'REPLY_THREADS') this.threadList.filter((t) => t['status'] === 'AWAITING_AI').forEach((t) => (t['status'] = 'AI_REPLIED'));
      this.publish(job);
    }, JOB_DONE_AFTER_MS);
    return job;
  }

  /** Bộ lọc dùng chung cho danh sách và số đếm thảo luận. */
  private filterThreads(q: ReadonlyMap<string, string>): Rec[] {
    const days = Number(q.get('days'));
    return this.threadList.filter((t) =>
      (!q.get('runId') || t['runId'] === q.get('runId')) &&
      (!q.get('setupCode') || t['setupCode'] === q.get('setupCode')) &&
      (!(days > 0) || Date.parse(t['updatedAt']) >= Date.now() - days * 86_400_000));
  }

  handlers(): MockHandler[] {
    const ok = (data: unknown): MockResult => ({ status: 200, data });
    const err = (status: number, errorCode: string, errorMessage: string, data?: unknown): MockResult => ({ status, errorCode, errorMessage, data });
    return [
      {
        method: 'GET',
        pattern: '/setups/summary',
        handle: (r) => {
          const q = r.query;
          let list = [...this.rows];
          const status = q.get('status');
          if (status) list = list.filter((s) => s['status'] === status);
          const side = q.get('side');
          if (side) list = list.filter((s) => s['side'] === side);
          const verdict = q.get('verdict');
          if (verdict) list = list.filter((s) => (verdict === 'PASS' ? s['latestRun']?.['pass'] === true : s['latestRun']?.['pass'] === false));
          if (q.get('awaitingAi') === 'true') list = list.filter((s) => s['threadsAwaitingAi'] > 0);
          const text = q.get('q')?.toLowerCase();
          if (text) list = list.filter((s) => String(s['code']).toLowerCase().includes(text));
          const sort = q.get('sort');
          if (sort === 'cagrPct,asc') list.sort((a, b) => (a['latestRun']?.['cagrPct'] ?? -1) - (b['latestRun']?.['cagrPct'] ?? -1));
          else list.sort((a, b) => (b['latestRun']?.['cagrPct'] ?? -1) - (a['latestRun']?.['cagrPct'] ?? -1));
          return ok(page(list, q));
        },
      },
      { method: 'GET', pattern: '/setups/summary/counts', handle: () => ok(fx.setupCounts(this.rows)) },
      {
        method: 'POST',
        pattern: '/setups/validate',
        handle: (r) => {
          const body = JSON.stringify(r.body ?? {});
          // Như BE thật: một lỗi trên một tham số → 400 kèm `data.errors`.
          if (body.includes('"BAD_PARAM"')) return err(400, 'TRADE_BOT_SETUP_VALIDATION_FAILED', 'Setup không hợp lệ', { errors: [{ field: 'rule.rule.children[0].rule.params.period', code: 'OUT_OF_RANGE', message: 'period phải trong 2–50' }] });
          if (body.includes('"BAD"')) return err(400, 'TRADE_BOT_SETUP_VALIDATION_FAILED', 'Setup không hợp lệ', { errors: [{ field: 'entry.rule', message: 'Rule "BAD" không tồn tại' }] });
          return ok({ valid: true, warmupBars: 80, facts: [] });
        },
      },
      {
        method: 'POST',
        pattern: '/setups',
        handle: (r) => {
          const code = String((r.body as Rec)?.['code'] ?? 'SELL_RES_REJECT');
          const v = (this.rows.find((s) => s['code'] === code)?.['latestVersion'] ?? 0) + 1;
          const row = this.rows.find((s) => s['code'] === code);
          if (row) row['latestVersion'] = v;
          return ok({ version: v, status: 'DRAFT', changeSummary: 'Bản nháp mới', createdAt: fx.iso(0), bestRun: null, liveParams: null, approvedRunId: null });
        },
      },
      {
        method: 'GET',
        pattern: '/setups/:code/versions/:version',
        handle: (r) => {
          const row = this.rows.find((s) => s['code'] === r.params['code']);
          if (!row) return err(404, 'SETUP_NOT_FOUND', 'Không tìm thấy setup');
          return ok({ ...row, spec: fx.setupSpec(row['code'], Number(r.params['version'])) });
        },
      },
      {
        method: 'GET',
        pattern: '/setups/:code/versions',
        handle: (r) => {
          const v = fx.setupVersions(r.params['code']);
          return v.length ? ok(v) : err(404, 'SETUP_NOT_FOUND', 'Không tìm thấy setup');
        },
      },
      { method: 'GET', pattern: '/setups/:code/live-vs-backtest', handle: (r) => ok(fx.liveVsBacktest(r.params['code'])) },
      {
        method: 'GET',
        pattern: '/setups/:code/notes',
        handle: (r) => {
          const data = r.params['code'] === 'SELL_RES_REJECT' ? this.noteList.map(beNote) : [];
          return ok({ data, metadata: { currentPage: 0, size: 100, totalElements: data.length, totalPages: 1 } });
        },
      },
      {
        method: 'PATCH',
        pattern: '/setups/:code/notes/:id',
        handle: (r) => {
          const n = this.noteList.find((x) => x['id'] === r.params['id']);
          if (!n) return err(404, 'NOTE_NOT_FOUND', 'Không tìm thấy ghi chú');
          n['conclusion'] = (r.body as Rec)['conclusion'];
          return ok(beNote(n));
        },
      },
      {
        method: 'DELETE',
        pattern: '/setups/:code/notes/:id',
        handle: (r) => {
          const i = this.noteList.findIndex((x) => x['id'] === r.params['id']);
          if (i >= 0) this.noteList.splice(i, 1);
          return ok({});
        },
      },
      {
        method: 'POST',
        pattern: '/setups/:code/versions/:version/approve',
        handle: (r) => {
          const body = r.body as Rec;
          if (!body?.['reason']) return err(422, 'TRADE_BOT_APPROVE_REJECTED', 'Thiếu lý do', { violations: [{ rule: 'REASON_REQUIRED', message: 'Lý do duyệt không được trống' }] });
          const run = fx.runDetail(String(body['runId']));
          if (!run || run['pass'] !== true || run['mode'] !== 'WALK_FORWARD') {
            return err(422, 'TRADE_BOT_APPROVE_REJECTED', 'Run không đủ điều kiện duyệt', { violations: [{ rule: 'RUN_NOT_PASS', message: 'Run chưa ĐẠT hoặc không phải WALK_FORWARD' }] });
          }
          const row = this.rows.find((s) => s['code'] === r.params['code']);
          if (row) {
            row['status'] = 'APPROVED';
            row['approvedVersion'] = Number(r.params['version']);
          }
          return ok({ version: Number(r.params['version']), status: 'APPROVED', changeSummary: 'Đã duyệt', createdAt: fx.iso(0), bestRun: null, liveParams: null, approvedRunId: body['runId'] });
        },
      },
      {
        method: 'POST',
        pattern: '/setups/:code/disable',
        handle: (r) => {
          const row = this.rows.find((s) => s['code'] === r.params['code']);
          if (row) row['status'] = 'DISABLED';
          return ok({});
        },
      },
      {
        method: 'GET',
        pattern: '/setups/:code',
        handle: (r) => {
          const row = this.rows.find((s) => s['code'] === r.params['code']);
          return row ? ok({ ...row, spec: fx.setupSpec(row['code'], row['latestVersion']) }) : err(404, 'SETUP_NOT_FOUND', 'Không tìm thấy setup');
        },
      },
      {
        method: 'GET',
        pattern: '/runs',
        handle: (r) => {
          const code = r.query.get('setupCode');
          const list = this.rows
            .filter((s) => (code ? s['code'] === code : true) && s['latestRun'])
            .map((s) => fx.runDetail(s['latestRun']['runId']))
            .filter((x): x is Rec => !!x);
          if (code === 'SELL_RES_REJECT') list.push(fx.runDetail('run_3ac') as Rec);
          return ok(page(list, r.query));
        },
      },
      {
        method: 'GET',
        pattern: '/runs/:runId/trades',
        handle: (r) => {
          let list = this.trades(r.params['runId']);
          const q = r.query;
          if (q.get('instrument')) list = list.filter((t) => t['instrumentId'] === q.get('instrument'));
          if (q.get('exitReason')) list = list.filter((t) => t['exitReason'] === q.get('exitReason'));
          if (q.get('year')) list = list.filter((t) => t['year'] === Number(q.get('year')));
          if (q.get('minR')) list = list.filter((t) => t['r'] >= Number(q.get('minR')));
          if (q.get('maxR')) list = list.filter((t) => t['r'] <= Number(q.get('maxR')));
          return ok(page(list.map(beTrade), r.query));
        },
      },
      {
        method: 'GET',
        pattern: '/runs/:runId/trades/:instrumentId/:tradeNo/overlays',
        handle: (r) => {
          const t = this.trades(r.params['runId']).find((x) => x['tradeNo'] === Number(r.params['tradeNo']));
          return t
            ? ok({ entryTime: t['entryAt'], exitTime: t['exitAt'], entryPrice: t['entryPrice'], exitPrice: t['exitPrice'], sl: t['sl'], tp: t['tp'], zoneTop: Math.round(t['sl'] * 1.003 * 100) / 100, zoneBottom: Math.round(t['entryPrice'] * 100) / 100 })
            : err(404, 'TRADE_NOT_FOUND', 'Không tìm thấy lệnh');
        },
      },
      {
        method: 'GET',
        pattern: '/runs/:runId/trades/:instrumentId/:tradeNo',
        handle: (r) => {
          const t = this.trades(r.params['runId']).find((x) => x['tradeNo'] === Number(r.params['tradeNo']));
          if (!t) return err(404, 'TRADE_NOT_FOUND', 'Không tìm thấy lệnh');
          return ok(beTrade(t));
        },
      },
      {
        method: 'GET',
        pattern: '/charts/candles',
        handle: (r) => {
          const instrumentId = r.query.get('instrumentId') ?? '';
          const from = Date.parse(r.query.get('from') ?? '');
          const to = Date.parse(r.query.get('to') ?? '');
          if (!instrumentId || !Number.isFinite(from) || !Number.isFinite(to) || to < from) return err(422, 'TRADE_BOT_INVALID_RANGE', 'Khoảng thời gian không hợp lệ');
          let anchor: { time: number; price: number } | null = null;
          for (const list of this.tradesByRun.values()) {
            const t = list.find((x) => x['instrumentId'] === instrumentId && Date.parse(x['entryAt']) >= from && Date.parse(x['entryAt']) <= to);
            if (t) {
              anchor = { time: Date.parse(t['entryAt']), price: t['entryPrice'] };
              break;
            }
          }
          if (to < fx.DATA_START) return ok([]);
          const bars = fx.buildCandles(instrumentId, r.query.get('tf') ?? 'H1', r.query.get('from') && from < fx.DATA_START ? fx.DATA_START : from, to, anchor);
          return ok(bars.map((b) => ({ openTime: new Date(b['t']).toISOString(), open: b['o'], high: b['h'], low: b['l'], close: b['c'], volume: b['v'], incomplete: false })));
        },
      },
      { method: 'GET', pattern: '/runs/:runId/loss-analysis', handle: () => ok(beLossAnalysis(fx.lossAnalysis())) },
      { method: 'GET', pattern: '/runs/:runId/reviews', handle: (r) => ok(fx.reviews(r.params['runId'])) },
      { method: 'POST', pattern: '/runs/:runId/report', handle: () => ok({ reportId: 'rep_1' }) },
      { method: 'GET', pattern: '/reports/:file', handle: () => ({ raw: '<!doctype html><meta charset="utf-8"><title>Báo cáo</title><h1>Báo cáo (mock)</h1>' }) },
      {
        method: 'GET',
        pattern: '/runs/:runId',
        handle: (r) => {
          const run = fx.runDetail(r.params['runId']);
          return run ? ok(run) : err(404, 'RUN_NOT_FOUND', 'Không tìm thấy lần chạy');
        },
      },
      {
        method: 'GET',
        pattern: '/threads/counts',
        handle: (r) => {
          const list = this.filterThreads(r.query);
          const of = (status: string) => list.filter((t) => t['status'] === status).length;
          return ok({ awaitingAi: of('AWAITING_AI'), aiReplied: of('AI_REPLIED'), resolved: of('RESOLVED') });
        },
      },
      {
        method: 'GET',
        pattern: '/threads',
        handle: (r) => {
          const q = r.query;
          let list = this.filterThreads(q);
          if (q.get('status')) {
            const allowed = String(q.get('status')).split(',');
            list = list.filter((t) => allowed.includes(t['status']));
          }
          list.sort((a, b) => Date.parse(b['updatedAt']) - Date.parse(a['updatedAt']));
          return ok(page(list.map(beThread), q));
        },
      },
      {
        method: 'POST',
        pattern: '/threads',
        handle: (r) => {
          const b = r.body as Rec;
          const t: Rec = {
            id: `thr_${++this.seq}`, runId: b['runId'], setupCode: 'SELL_RES_REJECT', anchor: mockAnchor(b['anchor']), status: 'AWAITING_AI',
            messages: [{ id: `m_${++this.seq}`, author: { type: 'USER', name: 'lamld' }, body: b['body'], createdAt: fx.iso(0) }],
            conclusion: null, aiConclusion: null, createdAt: fx.iso(0), updatedAt: fx.iso(0),
          };
          this.threadList.unshift(t);
          return { status: 201, data: beThread(t) };
        },
      },
      {
        method: 'POST',
        pattern: '/threads/:id/messages',
        handle: (r) => {
          const t = this.threadList.find((x) => x['id'] === r.params['id']);
          if (!t) return err(404, 'THREAD_NOT_FOUND', 'Không tìm thấy luồng');
          t['messages'].push({ id: `m_${++this.seq}`, author: { type: 'USER', name: 'lamld' }, body: (r.body as Rec)['body'], createdAt: fx.iso(0) });
          t['status'] = 'AWAITING_AI';
          t['updatedAt'] = fx.iso(0);
          return ok(beThread(t));
        },
      },
      {
        method: 'POST',
        pattern: '/threads/:id/resolve',
        handle: (r) => {
          const t = this.threadList.find((x) => x['id'] === r.params['id']);
          if (!t) return err(404, 'THREAD_NOT_FOUND', 'Không tìm thấy luồng');
          t['status'] = 'RESOLVED';
          t['conclusion'] = (r.body as Rec)['conclusion'];
          this.noteList.unshift({ id: `note_${++this.seq}`, setupCode: t['setupCode'], conclusion: t['conclusion'], sourceThreadId: t['id'], createdAt: fx.iso(0), mine: true });
          return ok(beThread(t));
        },
      },
      {
        method: 'POST',
        pattern: '/threads/:id/reopen',
        handle: (r) => {
          const t = this.threadList.find((x) => x['id'] === r.params['id']);
          if (!t) return err(404, 'THREAD_NOT_FOUND', 'Không tìm thấy luồng');
          t['status'] = 'AWAITING_AI';
          t['conclusion'] = null;
          return ok(beThread(t));
        },
      },
      {
        method: 'GET',
        pattern: '/threads/:id',
        handle: (r) => {
          const t = this.threadList.find((x) => x['id'] === r.params['id']);
          return t ? ok(beThread(t)) : err(404, 'THREAD_NOT_FOUND', 'Không tìm thấy luồng');
        },
      },
      {
        method: 'POST',
        pattern: '/ai-jobs',
        handle: (r) => {
          const b = r.body as Rec;
          const key = targetKeyOf(b['type'], b['target'] ?? {});
          const running = this.jobList.find((j) => j['targetKey'] === key && (j['status'] === 'QUEUED' || j['status'] === 'RUNNING'));
          if (running) return err(409, 'AI_JOB_ALREADY_RUNNING', 'Đã có AI job đang chạy cho mục tiêu này', { jobId: running['id'] });
          return { status: 201, data: beAiJob(this.startJob(b['type'], b['target'] ?? {}, b['note'] ?? null)) };
        },
      },
      {
        method: 'GET',
        pattern: '/ai-jobs',
        handle: (r) => {
          let list = [...this.jobList];
          if (r.query.get('type')) list = list.filter((j) => j['type'] === r.query.get('type'));
          if (r.query.get('status')) list = list.filter((j) => j['status'] === r.query.get('status'));
          const days = Number(r.query.get('days'));
          if (days > 0) list = list.filter((j) => Date.parse(j['createdAt']) >= Date.now() - days * 86_400_000);
          return ok(page(list.map(beAiJob), r.query));
        },
      },
      {
        method: 'POST',
        pattern: '/ai-jobs/:id/stop',
        handle: (r) => {
          const j = this.jobList.find((x) => x['id'] === r.params['id']);
          if (!j) return err(404, 'AI_JOB_NOT_FOUND', 'Không tìm thấy AI job');
          if (j['status'] === 'QUEUED' || j['status'] === 'RUNNING') {
            j['status'] = 'STOPPED';
            j['finishedAt'] = fx.iso(0);
            this.publish(j);
          }
          return ok(beAiJob(j));
        },
      },
      { method: 'GET', pattern: '/ai-jobs/:id/log', handle: (r) => ok(page(this.liveCalls.get(r.params['id']) ?? fx.jobCalls(r.params['id']), r.query)) },
      {
        method: 'GET',
        pattern: '/ai-jobs/:id',
        handle: (r) => {
          const j = this.jobList.find((x) => x['id'] === r.params['id']);
          return j ? ok(beAiJob(j)) : err(404, 'AI_JOB_NOT_FOUND', 'Không tìm thấy AI job');
        },
      },
    ];
  }
}
