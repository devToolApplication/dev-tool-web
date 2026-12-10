import { describe, expect, it, vi } from 'vitest';
import { render } from '../../../testing/render';
import type { Run } from '../../../models/run/run.model';
import { CompareWithDialog } from './compare-with.dialog';

type I = { picked: { set(v: string | null): void }; options(): { value: string }[]; confirm(): void };
const run = (runId: string, version = 1) => ({ runId, version }) as unknown as Run;

describe('CompareWithDialog', () => {
  it('lựa chọn không gồm chính run đang xem', () => {
    const { c } = render(CompareWithDialog, { visible: true, currentRunId: 'r1', runs: [run('r1'), run('r2'), run('r3', 2)] });
    expect((c as unknown as I).options().map((o) => o.value)).toEqual(['r2', 'r3']);
  });
  it('chưa chọn → không phát; đã chọn → phát chosen', () => {
    const { c } = render(CompareWithDialog, { visible: true, currentRunId: 'r1', runs: [run('r2')] });
    const fn = vi.fn();
    c.chosen.subscribe(fn);
    const i = c as unknown as I;
    i.confirm();
    expect(fn).not.toHaveBeenCalled();
    i.picked.set('r2');
    i.confirm();
    expect(fn).toHaveBeenCalledWith('r2');
  });
});
