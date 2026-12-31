export interface TranslationResultRow {
  readonly id: string;
  readonly source: string | null;
  readonly translated: string;
}

export interface TranslationView {
  readonly type: 'translation';
  readonly rows: readonly TranslationResultRow[];
}

export type ReviewSeverity = 'BLOCKER' | 'MAJOR' | 'MINOR';

export interface ReviewResultIssue {
  readonly segmentId: string;
  readonly severity: ReviewSeverity;
  readonly note: string;
  readonly source: string | null;
  readonly translated: string | null;
}

export interface ReviewView {
  readonly type: 'review';
  readonly passed: boolean;
  readonly issues: readonly ReviewResultIssue[];
}

export type ResultView = TranslationView | ReviewView;

interface PromptSegment {
  readonly id: string;
  readonly text: string;
}

interface RawReviewIssue {
  readonly segmentId: string;
  readonly severity: ReviewSeverity;
  readonly note: string;
}

const severities: readonly ReviewSeverity[] = ['BLOCKER', 'MAJOR', 'MINOR'];

export function toResultView(
  block: string,
  result: unknown,
  prompt: string,
  input: unknown = null,
): TranslationView | ReviewView | null {
  const normalizedBlock = block.toLowerCase();
  const data = record(result);
  if (!data) return null;

  if (normalizedBlock === 'translate' || normalizedBlock === 'fix') {
    const segments = translationSegments(data['segments']);
    if (!segments) return null;
    const sourceById = new Map(
      (inputSegments(input, 'segments') ?? promptSegments(prompt)).map((segment) => [
        segment.id,
        segment.text,
      ]),
    );
    return {
      type: 'translation',
      rows: segments.map((segment) => ({
        id: segment.id,
        source: sourceById.get(segment.id) ?? null,
        translated: segment.text,
      })),
    };
  }

  if (normalizedBlock === 'meaning' || normalizedBlock === 'style' || normalizedBlock === 'qa') {
    const status = data['status'];
    const rawIssues = data['issues'];
    if (
      (status !== 'PASS' && status !== 'FAIL' && status !== 'BLOCKED') ||
      !Array.isArray(rawIssues)
    ) {
      return null;
    }
    const issues = rawIssues.map(reviewIssue);
    if (issues.some((issue) => issue === null)) return null;
    const sourceById = new Map(
      (inputSegments(input, 'segments') ?? promptSegments(prompt)).map((item) => [
        item.id,
        item.text,
      ]),
    );
    const translationById = new Map(
      (inputSegments(input, 'translation') ?? promptSegments(prompt, 'translation')).map(
        (item) => [item.id, item.text],
      ),
    );
    const ordered = (issues as RawReviewIssue[])
      .map((issue, index) => ({
        ...issue,
        translated: translationById.get(issue.segmentId) ?? null,
        index,
      }))
      .sort(
        (left, right) =>
          severityRank(left.severity) - severityRank(right.severity) || left.index - right.index,
      )
      .map((issue) => ({
        segmentId: issue.segmentId,
        severity: issue.severity,
        note: issue.note,
        source: sourceById.get(issue.segmentId) ?? null,
        translated: issue.translated,
      }));
    return { type: 'review', passed: status === 'PASS', issues: ordered };
  }

  return null;
}

export function formatTaskDuration(
  startedAt: string | null,
  finishedAt: string | null,
): string | null {
  if (!startedAt || !finishedAt) return null;
  const started = Date.parse(startedAt);
  const finished = Date.parse(finishedAt);
  if (!Number.isFinite(started) || !Number.isFinite(finished) || finished < started) return null;
  const seconds = Math.floor((finished - started) / 1000);
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const remainder = seconds % 60;
  if (hours > 0) return `${hours}h ${String(minutes).padStart(2, '0')}m`;
  if (minutes > 0) return `${minutes}m ${String(remainder).padStart(2, '0')}s`;
  return `${remainder}s`;
}

function promptSegments(prompt: string, key = 'segments'): PromptSegment[] {
  const parsed = promptData(prompt);
  return translationSegments(parsed?.[key]) ?? [];
}

function inputSegments(input: unknown, key: 'segments' | 'translation'): PromptSegment[] | null {
  return translationSegments(record(input)?.[key]);
}

function promptData(prompt: string): Record<string, unknown> | null {
  const dataHeading = '## Dữ liệu\n';
  const dataIndex = prompt.lastIndexOf(dataHeading);
  if (dataIndex >= 0) {
    try {
      return record(JSON.parse(prompt.slice(dataIndex + dataHeading.length).trim()) as unknown);
    } catch {
      return null;
    }
  }
  try {
    return record(JSON.parse(prompt.trim()) as unknown);
  } catch {
    return null;
  }
}

function translationSegments(value: unknown): PromptSegment[] | null {
  if (!Array.isArray(value)) return null;
  const segments = value.map((item) => {
    const candidate = record(item);
    if (typeof candidate?.['id'] !== 'string' || typeof candidate['text'] !== 'string') return null;
    return { id: candidate['id'], text: candidate['text'] };
  });
  return segments.some((segment) => segment === null) ? null : (segments as PromptSegment[]);
}

function reviewIssue(value: unknown): RawReviewIssue | null {
  const candidate = record(value);
  if (
    typeof candidate?.['segmentId'] !== 'string' ||
    !severities.includes(candidate['severity'] as ReviewSeverity) ||
    typeof candidate['note'] !== 'string'
  ) {
    return null;
  }
  return {
    segmentId: candidate['segmentId'],
    severity: candidate['severity'] as ReviewSeverity,
    note: candidate['note'],
  };
}

function record(value: unknown): Record<string, unknown> | null {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function severityRank(severity: ReviewSeverity): number {
  return severities.indexOf(severity);
}
