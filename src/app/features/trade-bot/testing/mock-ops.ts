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

  private series(base: number, amp: number, step: number): { time: number; value: number }[] {
    const now = Date.now();
    return Array.from({ length: 24 }, (_, i) => ({ time: now - (23 - i) * HOUR, value: Math.round(base + Math.sin(i / 3 + step) * amp + (i % 5) * 3) }));
  }

  handlers(): MockHandler[] {
    const ok = (data: unknown): MockResult => ({ status: 200, data });
    return [
      {
        method: 'GET',
        pattern: '/ops/overview',
        handle: () => {
          const now = Date.now();
          const weight = this.series(900, 220, 1);
          return ok({
            updatedAt: now,
            issues: [
              { severity: 'error', area: 'sync', message: 'DOGEUSDT: đồng bộ lỗi (HTTP 429)' },
              { severity: 'warning', area: 'websocket', message: 'ADAUSDT: nến live chậm hơn 20 giây' },
            ],
            websocket: { state: 'SLOW', connections: 3, streams: 24, reconnects24h: 4, latencyP95Ms: 420, staleSymbols: ['ADAUSDT'] },
            sync: { lastSyncAt: now - 45_000, failing: [{ symbol: 'DOGEUSDT', error: 'HTTP 429 — vượt giới hạn weight' }], weightUsed: 1480, weightLimit: 2400, rateLimit429: 2, rateLimit418: 0 },
            backfill: [
              { symbol: 'XRPUSDT', monthsDone: 21, monthsTotal: 30 },
              { symbol: 'LINKUSDT', monthsDone: 6, monthsTotal: 30 },
            ],
            queue: this.queue,
            recentFailed: [{ runId: 'run_f1', setupCode: 'BRK_RETEST', errorMessage: 'Thiếu dữ liệu nến SOLUSDT 2024-09', at: now - 3 * HOUR }],
            wsLatencySeries: this.series(260, 90, 0),
            weightSeries: weight,
            rateLimitEvents: [now - 5 * HOUR, now - 90 * 60_000],
            sectionErrors: {},
          });
        },
      },
      {
        method: 'POST',
        pattern: '/ops/runs/:runId/cancel',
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
