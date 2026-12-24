/** Cấu hình một loại máy đọc giọng; trùng JSON của tool-mcrs nên không map riêng. */
export interface TtsProfile {
  readonly llmType: string;
  readonly name: string;
  readonly image: string;
  readonly installScript: string;
  readonly env: Readonly<Record<string, string>>;
  readonly diskGb: number;
  readonly gpuNames: readonly string[];
  readonly maxPricePerHour: number;
  readonly port: number;
  readonly installMinutes: number;
  readonly idleMinutes: number;
  readonly maxLifetimeMinutes: number;
  readonly voices: readonly string[];
  readonly batchSize: number;
  readonly gpuBatch: number;
  readonly enabled: boolean;
}
