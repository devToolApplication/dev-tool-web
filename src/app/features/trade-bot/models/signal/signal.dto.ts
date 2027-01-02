import type { SignalGradeLevel } from './signal.model';

export interface SignalGradeDto {
  readonly level: SignalGradeLevel;
  readonly comment: string;
  readonly gradedAt: string;
}

export interface SignalDto {
  readonly id?: unknown;
  readonly setup?: unknown;
  readonly instrumentId?: unknown;
  readonly barTime?: unknown;
  readonly side?: unknown;
  readonly status?: unknown;
  readonly plan?: unknown;
  readonly outcome?: unknown;
  readonly grade?: SignalGradeDto | null;
}
