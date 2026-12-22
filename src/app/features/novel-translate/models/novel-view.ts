import type { StateCounts } from './novel.model';

const LANGUAGES: Record<string, string> = {
  zh: 'Trung',
  vi: 'Việt',
  en: 'Anh',
  ja: 'Nhật',
  ko: 'Hàn',
};

/** "zh-CN → vi" viết thành "Trung → Việt"; mã lạ giữ nguyên. */
export function languagePair(source: string, target: string): string {
  const name = (code: string) => LANGUAGES[code.split('-')[0].toLowerCase()] ?? code;
  return `${name(source)} → ${name(target)}`;
}

export interface Progress {
  readonly done: number;
  readonly review: number;
  readonly running: number;
  readonly pending: number;
  readonly total: number;
}

export function progressOf(counts: StateCounts): Progress {
  const done = counts.QA_PASSED + counts.APPROVED;
  const review = counts.NEEDS_REVIEW;
  const running = counts.TRANSLATING;
  const pending = counts.NOT_TRANSLATED;
  return { done, review, running, pending, total: done + review + running + pending };
}
