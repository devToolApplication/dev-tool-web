import type { Machine } from './machine.model';

export interface MachineDto extends Omit<Machine, 'startedAt'> {
  readonly startedAt: string | null;
}
