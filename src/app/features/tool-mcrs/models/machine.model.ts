export type MachineStatus = 'RUNNING' | 'STARTING' | 'STOPPED' | 'UNKNOWN';

export interface Machine {
  readonly id: number;
  readonly label: string | null;
  readonly gpuName: string | null;
  readonly gpuCount: number;
  readonly pricePerHour: number;
  readonly status: MachineStatus;
  readonly rawStatus: string | null;
  readonly startedAt: Date | null;
}
