export type AudioStatus = 'CASTING' | 'QUEUED' | 'DONE' | 'FAILED' | 'CANCELLED';
export type SpeakerMode = 'SINGLE' | 'DIALOGUE' | 'CHARACTER';

export interface VoiceProfile {
  readonly llmType: string;
  readonly name: string;
  readonly voices: readonly string[];
  /** Tên giọng → fileId của đoạn đọc mẫu. */
  readonly voiceSamples?: Readonly<Record<string, string>>;
  readonly enabled: boolean;
}

export interface AudioSettings {
  readonly llmType: string;
  readonly mode: SpeakerMode;
  readonly narratorVoice: string;
  readonly dialogueVoice: string | null;
  readonly characterVoices: Readonly<Record<string, string>>;
}

export interface ChapterAudio {
  readonly chapterId: string;
  readonly status: AudioStatus;
  readonly fileId?: string;
  readonly error?: string;
  /** Bản dịch đã đổi sau khi đọc. */
  readonly stale: boolean;
}

export interface QueueAudioResult {
  readonly queued: readonly string[];
  readonly skipped: readonly { readonly chapterId: string; readonly reason: string }[];
}

export interface CancelAudioResult {
  readonly cancelled: readonly string[];
  readonly running: readonly string[];
}
