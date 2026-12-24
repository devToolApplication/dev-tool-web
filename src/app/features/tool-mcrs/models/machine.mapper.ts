import type { MachineDto } from './machine.dto';
import type { Machine } from './machine.model';

export function toMachine(dto: MachineDto): Machine {
  return { ...dto, startedAt: dto.startedAt ? new Date(dto.startedAt) : null };
}
