import { AI_ASSESSMENT, ANCHOR_TYPE, THREAD_STATUS, oneOf } from '../status';
import type { AiAssessment, AnchorType, ThreadStatus } from '../status';
import type { Note, Thread, ThreadCounts, ThreadMessage } from './thread.model';

type Rec = Record<string, any>;

function toMessage(d: Rec): ThreadMessage {
  const a = d['assessment'] as Rec | null | undefined;
  return {
    id: String(d['id']),
    authorType: d['author']?.['type'] === 'AI' ? 'AI' : 'USER',
    authorName: String(d['author']?.['name'] ?? ''),
    body: String(d['body'] ?? ''),
    assessment: a ? { supported: a['supported'] ?? [], notSupported: a['notSupported'] ?? [] } : null,
    createdAt: String(d['createdAt'] ?? ''),
  };
}

export function toThread(d: Rec): Thread {
  const c = d['aiConclusion'] as Rec | null | undefined;
  const assessment = c ? oneOf(AI_ASSESSMENT, c['assessment']) : null;
  return {
    id: String(d['id']),
    runId: String(d['runId'] ?? ''),
    setupCode: String(d['setupCode'] ?? ''),
    anchor: {
      type: (oneOf(ANCHOR_TYPE, d['anchor']?.['type']) ?? 'RUN') as AnchorType,
      ref: d['anchor']?.['ref'] ?? {},
    },
    status: (oneOf(THREAD_STATUS, d['status']) ?? 'AWAITING_AI') as ThreadStatus,
    messages: ((d['messages'] as Rec[] | undefined) ?? []).map(toMessage),
    conclusion: typeof d['conclusion'] === 'string' ? d['conclusion'] : null,
    aiConclusion: c && assessment ? { assessment: assessment as AiAssessment, summary: String(c['summary'] ?? '') } : null,
    createdAt: String(d['createdAt'] ?? ''),
    updatedAt: String(d['updatedAt'] ?? d['createdAt'] ?? ''),
  };
}

export function toThreadCounts(d: Rec | null | undefined): ThreadCounts | null {
  if (!d) return null;
  return { AWAITING_AI: d['AWAITING_AI'] ?? 0, AI_REPLIED: d['AI_REPLIED'] ?? 0, RESOLVED: d['RESOLVED'] ?? 0 };
}

export function toNote(d: Rec): Note {
  return {
    id: String(d['id']),
    setupCode: String(d['setupCode'] ?? ''),
    conclusion: String(d['conclusion'] ?? ''),
    sourceThreadId: typeof d['sourceThreadId'] === 'string' ? d['sourceThreadId'] : null,
    createdAt: String(d['createdAt'] ?? ''),
    mine: d['mine'] === true,
  };
}
