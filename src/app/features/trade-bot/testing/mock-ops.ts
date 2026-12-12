import { Injectable } from '@angular/core';
import type { MockHandler, MockResult } from './mock-handler';

type Rec = Record<string, any>;
const HOUR = 3_600_000;

/** Mock Vận hành (`/admin/ops/*`): hàng đợi backtest đổi trạng thái khi Huỷ, số liệu có dao động nhẹ theo thời gian. */
@Injectable({ providedIn: 'root' })
export class MockDbOps {
  private readonly queue: Rec[] = [
    { runId: 'run_q1', position: 1, setupCode: 'SELL_RES_REJECT', status: 'RUNNING', createdBy: 'ai-agent', byAi: true, etaSec: 95 },
    { runId: 'run_q2', position: 2, setupCode: 'BRK_RETEST', status: 'QUEUED', createdBy: 'ai-agent', byAi: true, etaSec: 240 },
    { runId: 'run_q3', position: 3, setupCode: 'SELL_RES_REJECT', status: 'QUEUED', createdBy: 'lamld', byAi: false, etaSec: 420 },
    { runId: 'run_q4', position: 4, setupCode: 'MEAN_REV_V2', status: 'QUEUED', createdBy: 'lamld', byAi: false, etaSec: 600 },
  ];

  handlers(): MockHandler[] {
    const ok = (data: unknown): MockResult => ({ status: 200, data });
    return [
      {
        method: 'GET',
        pattern: '/ops/overview',
        handle: () => {
          const now = Date.now();
          const iso = (t: number) => new Date(t).toISOString();
          return ok({
            websocket: { connections: 3, streams: 24, reconnects24h: 4, lagMs: 420, staleInstruments: 1 },
            sync: { lastRunAt: iso(now - 45_000), failing: ['DOGEUSDT'], weightUsed: 1480, weightLimit: 2400, http429Last24h: 2, http418Last24h: 0 },
            backfill: [
              { instrumentId: 'XRPUSDT', monthsDone: 21, monthsTotal: 30 },
              { instrumentId: 'LINKUSDT', monthsDone: 6, monthsTotal: 30 },
            ],
            queue: {
              active: this.queue.filter((q) => q['status'] === 'RUNNING' || q['status'] === 'QUEUED' || q['status'] === 'CANCELLED').map((q) => ({ runId: q['runId'], setupCode: q['setupCode'], version: 1, status: q['status'], progress: 0, startedAt: null })),
              failedRecent: [{ runId: 'run_f1', setupCode: 'BRK_RETEST', version: 1, errorCode: 'NO_DATA', finishedAt: iso(now - 3 * HOUR) }],
            },
            aiJobs: { running: 0, recent: [] },
          });
        },
      },
      {
        method: 'DELETE',
        pattern: '/runs/:runId',
        handle: (r): MockResult => {
          const row = this.queue.find((q) => q['runId'] === r.params['runId']);
          if (!row) return { status: 404, errorCode: 'RUN_NOT_FOUND', errorMessage: 'Không tìm thấy lần chạy' };
          row['status'] = 'CANCELLED';
          row['etaSec'] = null;
          return ok({ runId: row['runId'], status: 'CANCELLED' });
        },
      },
    ];
  }
}
