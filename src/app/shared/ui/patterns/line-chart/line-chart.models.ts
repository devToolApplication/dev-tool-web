export type LineTone = 'primary' | 'muted' | 'ok' | 'bad' | 'ai';

export interface LineSeriesInput {
  id: string;
  label: string;
  tone: LineTone;
  dashed?: boolean;
  points: { time: number; value: number }[];
}
