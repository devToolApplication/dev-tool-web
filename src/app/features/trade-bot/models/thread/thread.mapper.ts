import { AI_ASSESSMENT, ANCHOR_TYPE, THREAD_STATUS, oneOf } from '../status';
import type { AiAssessment, AnchorType, ThreadStatus } from '../status';
import type { Note, Thread, ThreadCounts, ThreadMessage, ThreadMessageAssessment } from './thread.model';
import { dto, dtoList, list, numOr0 } from '../dto';

type Rec = Record<string, unknown>;

function toMessage(d: Rec): ThreadMessage {
  const a = d['assessment'] as Rec | null | undefined;
  return {
    id: String(d['id']),
    authorType: dto(d['author'])['type'] === 'AI' ? 'AI' : 'USER',
    authorName: String(dto(d['author'])['name'] ?? ''),
    body: String(d['body'] ?? ''),
    assessment: a ? { supported: list<ThreadMessageAssessment['supported'][number]>(a['supported']), notSupported: list<ThreadMessageAssessment['notSupported'][number]>(a['notSupported']) } : null,
    createdAt: String(d['createdAt'] ?? ''),
  };
}

/** Giữ các trường neo kiểu chuỗi hoặc số. */
function toAnchorRef(v: unknown): Record<string, string | number> {
  const out: Record<string, string | number> = {};
  for (const [k, x] of Object.entries(dto(v))) if (typeof x === 'string' || typeof x === 'number') out[k] = x;
  return out;
}

export function toThread(d: Rec): Thread {
  const c = d['aiConclusion'] as Rec | null | undefined;
  const assessment = c ? oneOf(AI_ASSESSMENT, c['assessment']) : null;
  return {
    id: String(d['id']),
    runId: String(d['runId'] ?? ''),
    setupCode: String(d['setupCode'] ?? ''),
    anchor: {
      type: (oneOf(ANCHOR_TYPE, dto(d['anchor'])['type']) ?? 'RUN') as AnchorType,
      ref: toAnchorRef(dto(d['anchor'])['ref']),
    },
    status: (oneOf(THREAD_STATUS, d['status']) ?? 'AWAITING_AI') as ThreadStatus,
    messages: dtoList(d['messages']).map(toMessage),
    conclusion: typeof d['conclusion'] === 'string' ? d['conclusion'] : null,
    aiConclusion: c && assessment ? { assessment: assessment as AiAssessment, summary: String(c['summary'] ?? '') } : null,
    createdAt: String(d['createdAt'] ?? ''),
    updatedAt: String(d['updatedAt'] ?? d['createdAt'] ?? ''),
  };
}

export function toThreadCounts(d: Rec | null | undefined): ThreadCounts | null {
  if (!d) return null;
  return { AWAITING_AI: numOr0(d['AWAITING_AI']), AI_REPLIED: numOr0(d['AI_REPLIED']), RESOLVED: numOr0(d['RESOLVED']) };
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
