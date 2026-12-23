import { AI_ASSESSMENT, ANCHOR_TYPE, THREAD_STATUS, oneOf } from '../status';
import type { AiAssessment, AnchorType, ThreadStatus } from '../status';
import type { Anchor, Note, Thread, ThreadCounts, ThreadMessage, ThreadMessageAssessment } from './thread.model';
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

/** BE trả `{type, ref: chuỗi, params}`; web dùng `params` làm `ref`, ý review đổi `itemId` → `reviewItemId`. */
function toAnchor(v: unknown): Anchor {
  const a = dto(v);
  const type = (oneOf(ANCHOR_TYPE, a['type']) ?? 'RUN') as AnchorType;
  if (type === 'RUN') return { type, ref: {} };
  const params = toAnchorRef(a['params']);
  if (type !== 'REVIEW_ITEM') return { type, ref: params };
  const { itemId, ...rest } = params;
  return { type, ref: itemId === undefined ? rest : { ...rest, reviewItemId: itemId } };
}

/** Chỗ gắn của web → chuỗi `ref` đúng quy ước `ThreadEvidenceService` của BE. */
export function toWireAnchor(anchor: Anchor, runId: string, reviewId?: string | null): { type: AnchorType; ref: string } {
  const r = anchor.ref;
  const refs: Record<AnchorType, string> = {
    RUN: runId,
    REVIEW_ITEM: `${r['reviewId'] ?? reviewId ?? ''}#${r['reviewItemId'] ?? ''}`,
    LOSS_GROUP: `${r['dimension']}=${r['bucket']}`,
    TRADE: `${r['instrumentId']}#${r['tradeNo']}`,
    WINDOW: String(r['windowIndex']),
    INSTRUMENT: String(r['instrumentId']),
  };
  return { type: anchor.type, ref: refs[anchor.type] };
}

export function toThread(d: Rec): Thread {
  const c = d['aiConclusion'] as Rec | null | undefined;
  const assessment = c ? oneOf(AI_ASSESSMENT, c['assessment']) : null;
  return {
    id: String(d['id']),
    runId: String(d['runId'] ?? ''),
    setupCode: String(d['setupCode'] ?? ''),
    anchor: toAnchor(d['anchor']),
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
    sourceThreadId: typeof d['threadId'] === 'string' ? d['threadId'] : null,
    createdAt: String(d['createdAt'] ?? ''),
    mine: d['mine'] === true,
  };
}

/** `GET /setups/{code}/notes` trả một trang `{data, metadata}`. */
export function toNotes(raw: unknown): Note[] {
  return dtoList(Array.isArray(raw) ? raw : dto(raw)['data']).map(toNote);
}
