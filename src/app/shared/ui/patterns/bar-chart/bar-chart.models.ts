export interface BarSeries {
  readonly key: string;
  readonly labelKey: string;
  readonly color: string;
}

export interface BarDatum {
  readonly label: string;
  readonly values: Readonly<Record<string, number>>;
  readonly valueText: string;
  readonly highlighted?: boolean;
}
