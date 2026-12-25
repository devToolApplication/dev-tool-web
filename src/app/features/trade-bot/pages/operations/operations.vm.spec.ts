import { describe, expect, it } from 'vitest';
import type { OpsQueueItem } from '../../models/ops/ops.model';
import { buildQueueTableConfig, canCancel, etaText, filterQueue, issueCounts, queueCounts, weightPct, weightTone, wsVariant, clockText } from './operations.vm';

const q = (o: Partial<OpsQueueItem> = {}): OpsQueueItem => ({ runId: 'r', position: 1, setupCode: 'S', status: 'QUEUED', createdBy: 'u', byAi: false, etaSec: 60, ...o });

describe('operations.vm', () => {
  it('wsVariant + issueCounts + weight', () => {
    expect(wsVariant('OK')).toBe('success');
    expect(wsVariant('SLOW')).toBe('warning');
    expect(wsVariant('DOWN')).toBe('danger');
    expect(issueCounts([{ severity: 'error', area: 'sync', message: 'a' }, { severity: 'warning', area: 'ai', message: 'b' }, { severity: 'warning', area: 'ai', message: 'c' }])).toEqual({ errors: 1, warnings: 2, total: 3 });
    expect(weightPct(1480, 2400)).toBe(62);
    expect(weightPct(5, 0)).toBe(0);
    expect(weightPct(9999, 100)).toBe(100);
    expect([weightTone(10), weightTone(75), weightTone(95)]).toEqual(['success', 'warning', 'danger']);
  });

  it('etaText + clockText', () => {
    const t = (k: string) => (k.endsWith('minShort') ? 'phút' : 'giây');
    expect(etaText(95, t)).toBe('1 phút 35 giây');
    expect(etaText(40, t)).toBe('40 giây');
    expect(etaText(null, t)).toBe('—');
    expect(clockText(Date.UTC(2026, 11, 9, 18, 40, 12))).toBe('18:40:12');
    expect(clockText(null)).toBe('—');
  });

  it('lọc hàng đợi Tất cả / Của AI / Của tôi có số đếm; chỉ QUEUED/RUNNING được huỷ', () => {
    const list = [q({ runId: 'a', byAi: true }), q({ runId: 'b' }), q({ runId: 'c', status: 'CANCELLED' })];
    expect(queueCounts(list)).toEqual({ all: 3, ai: 1, mine: 2 });
    expect(filterQueue(list, 'ai').map((x) => x.runId)).toEqual(['a']);
    expect(filterQueue(list, 'mine').map((x) => x.runId)).toEqual(['b', 'c']);
    expect(canCancel(list[0])).toBe(true);
    expect(canCancel(list[2])).toBe(false);
  });

  it('chưa có người tạo/ETA thì ẩn hai cột đó', () => {
    const keys = buildQueueTableConfig((k) => k, { by: false, eta: false }).columns.map((c) => c.key);
    expect(keys).toEqual(['run', 'setup', 'status']);
  });

  it('chỉ có row action huỷ khi có quyền, đang chạy được khoá', () => {
    const queued = q({ runId: 'q1' });
    const running = q({ runId: 'r1', status: 'RUNNING' });
    const cfg = buildQueueTableConfig((key) => key, { by: true, eta: true }, true, new Set(['r1']));
    expect(cfg.columns.some((column) => column.key === 'actions')).toBe(false);
    expect(cfg.rowActions?.[0]?.id).toBe('cancel');
    expect(cfg.rowActions?.[0]?.disabled?.(queued)).toBe(false);
    expect(cfg.rowActions?.[0]?.disabled?.(running)).toBe(true);
    expect(buildQueueTableConfig((key) => key, { by: true, eta: true }, false).rowActions).toEqual([]);
  });
});
