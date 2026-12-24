import type { TtsProfile } from '../models/tts-profile.model';

export const aTtsProfile = (patch: Partial<TtsProfile> = {}): TtsProfile => ({
  llmType: 'vieneu-v3',
  name: 'VieNeu v3',
  image: 'pytorch/pytorch:2.4.0',
  installScript: 'pip install vieneu',
  env: { TTS_DEVICE: 'cuda' },
  diskGb: 30,
  gpuNames: ['RTX 3060'],
  maxPricePerHour: 0.2,
  port: 8443,
  installMinutes: 15,
  idleMinutes: 2,
  maxLifetimeMinutes: 240,
  voices: ['Binh', 'Lan'],
  batchSize: 8,
  gpuBatch: 32,
  enabled: true,
  ...patch,
});
