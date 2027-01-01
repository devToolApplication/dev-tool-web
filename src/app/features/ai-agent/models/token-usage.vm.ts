import type { StepRows, TokenUsageReport, TokenUsageTotals } from './token-usage.model';
import type { TokenUsageDay } from './token-usage.model';

export function hasUsage(report: TokenUsageReport | null | undefined): boolean {
  return report?.days.some((day) => day.tasks > 0) ?? false;
}

export function totals(_report: TokenUsageReport): TokenUsageTotals {
  const counts = _report.days.reduce(
    (sum, day) => ({
      newInput: sum.newInput + day.newInput,
      cachedInput: sum.cachedInput + day.cachedInput,
      output: sum.output + day.output,
      tasks: sum.tasks + day.tasks,
    }),
    { newInput: 0, cachedInput: 0, output: 0, tasks: 0 },
  );

  return { ...counts, total: counts.newInput + counts.cachedInput + counts.output };
}

export function stepRows(
  report: TokenUsageReport,
  flowKey: string,
  diagramNodeIds: readonly string[],
  diagramNodeNames: ReadonlyMap<string, string> = new Map(),
): StepRows {
  const steps = report.steps.filter((step) => step.flowKey === flowKey);
  const diagramNodeIdSet = new Set(diagramNodeIds);
  const current = diagramNodeIds.map((stepKey) => {
    const matchingSteps = steps.filter((step) => step.stepKey === stepKey);
    const first = matchingSteps[0];
    const combined = matchingSteps.reduce(
      (sum, step) => ({
        calls: sum.calls + step.calls,
        reruns: sum.reruns + step.reruns,
        newInput: sum.newInput + step.newInput,
        cachedInput: sum.cachedInput + step.cachedInput,
        output: sum.output + step.output,
      }),
      { calls: 0, reruns: 0, newInput: 0, cachedInput: 0, output: 0 },
    );
    const total = combined.newInput + combined.cachedInput + combined.output;

    return {
      flowKey,
      stepKey,
      stepName: first?.stepName ?? diagramNodeNames.get(stepKey) ?? stepKey,
      ...combined,
      total,
      percent: 0,
      average: combined.calls === 0 ? 0 : total / combined.calls,
    };
  });
  const currentTotal = current.reduce((sum, row) => sum + row.total, 0);
  const withPercentages = current
    .map((row) => ({ ...row, percent: currentTotal === 0 ? 0 : Math.round((row.total / currentTotal) * 100) }))
    .sort((left, right) => right.total - left.total);
  const legacy = steps
    .filter((step) => !diagramNodeIdSet.has(step.stepKey))
    .map((step) => {
      const total = step.newInput + step.cachedInput + step.output;
      return {
        ...step,
        total,
        percent: 0,
        average: step.calls === 0 ? 0 : total / step.calls,
      };
    })
    .sort((left, right) => right.total - left.total);

  return { current: withPercentages, legacy, total: currentTotal };
}

export function daysCsv(days: readonly TokenUsageDay[]): string {
  return [
    'date,tasks,newInput,cachedInput,output,total',
    ...days.map((day) => `${day.date},${day.tasks},${day.newInput},${day.cachedInput},${day.output},${day.newInput + day.cachedInput + day.output}`),
  ].join('\n');
}
