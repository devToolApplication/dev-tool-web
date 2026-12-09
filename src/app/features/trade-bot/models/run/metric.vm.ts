export type MetricFormat = 'percent' | 'number' | 'r';
export type MetricTone = 'default' | 'success' | 'danger' | 'warning';

export interface MetricVm {
  readonly key: string;
  readonly labelKey: string;
  readonly value: number | null;
  readonly format: MetricFormat;
  readonly hintKey?: string;
  readonly hintParams?: Readonly<Record<string, string | number>>;
  readonly tone: MetricTone;
}
