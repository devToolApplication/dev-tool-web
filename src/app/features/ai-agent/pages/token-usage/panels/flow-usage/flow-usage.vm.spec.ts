import { describe, expect, it } from 'vitest';
import type { StepRow } from '../../../../models/token-usage.model';
import { diagramDecorations } from './flow-usage.vm';

function step(stepKey: string, total: number, percent: number, calls: number): StepRow {
  return {
    flowKey: 'chapter', stepKey, stepName: stepKey, calls, reruns: 0,
    newInput: total, cachedInput: 0, output: 0, total, percent, average: calls === 0 ? 0 : total / calls,
  };
}

describe('diagramDecorations', () => {
  it('labels current nodes with compact token totals and percentages and marks the most expensive node', () => {
    const decorations = diagramDecorations([
      step('qa', 54_200_000, 46, 2),
      step('write', 63_600_000, 54, 4),
      step('not-run', 0, 0, 0),
    ]);

    expect(decorations.overlays).toEqual([
      { id: 'qa', label: '54,2 tr · 46%', className: 'app-token-node--used' },
      { id: 'write', label: '63,6 tr · 54%', className: 'app-token-node--top' },
      { id: 'not-run', label: 'chưa có' },
    ]);
    expect(decorations.markers).toEqual([
      { id: 'qa', marker: 'app-token-node--used' },
      { id: 'write', marker: 'app-token-node--top' },
    ]);
  });

  it('does not select a top node when every row is zero', () => {
    const decorations = diagramDecorations([step('not-run', 0, 0, 0)]);

    expect(decorations.markers).toEqual([]);
    expect(decorations.overlays).toEqual([{ id: 'not-run', label: 'chưa có' }]);
  });
});
