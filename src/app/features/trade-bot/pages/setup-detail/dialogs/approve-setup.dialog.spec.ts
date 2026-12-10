import { describe, expect, it, vi } from 'vitest';
import { render } from '../../../testing/render';
import type { Run } from '../../../models/run/run.model';
import { ApproveSetupDialog } from './approve-setup.dialog';

type I = { reason: { set(v: string): void }; eligible(): Run[]; selectedRunId(): string; canSubmit(): boolean; submit(): void };

const run = (runId: string, over: Partial<Run> = {}) => ({ runId, setupCode: 'S1', version: 2, mode: 'WALK_FORWARD', status: 'DONE', pass: true, finishedAt: new Date().toISOString(), summary: null, ...over }) as unknown as Run;

describe('ApproveSetupDialog', () => {
  it('chỉ liệt kê run walk-forward đạt, cùng phiên bản, còn mới', () => {
    const runs = [run('ok'), run('quick', { mode: 'QUICK' }), run('failed', { pass: false }), run('old-version', { version: 1 }), run('stale', { finishedAt: '2020-01-01T00:00:00Z' })];
    const { c } = render(ApproveSetupDialog, { visible: true, runs, version: 2 });
    expect((c as unknown as I).eligible().map((r) => r.runId)).toEqual(['ok']);
  });
  it('chọn sẵn run theo initialRunId; thiếu lý do thì không gửi, có lý do thì gửi kèm run', () => {
    const { c } = render(ApproveSetupDialog, { visible: true, runs: [run('a'), run('b')], version: 2, initialRunId: 'b' });
    const i = c as unknown as I;
    expect(i.selectedRunId()).toBe('b');
    const fn = vi.fn();
    c.confirm.subscribe(fn);
    i.submit();
    expect(fn).not.toHaveBeenCalled();
    i.reason.set(' Đạt ');
    i.submit();
    expect(fn).toHaveBeenCalledWith({ runId: 'b', reason: 'Đạt' });
  });
  it('không có run đủ điều kiện → không gửi được', () => {
    const { c } = render(ApproveSetupDialog, { visible: true, runs: [], version: 2 });
    (c as unknown as I).reason.set('x');
    expect((c as unknown as I).canSubmit()).toBe(false);
  });
});
