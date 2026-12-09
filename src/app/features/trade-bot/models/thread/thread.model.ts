import type { AiAssessment, AnchorType, ThreadStatus } from '../status';
import type { Evidence } from '../review/review.model';

export interface Anchor {
  readonly type: AnchorType;
  readonly ref: Readonly<Record<string, string | number>>;
}

export interface ThreadMessageAssessment {
  readonly supported: readonly { readonly text: string; readonly evidence: readonly Evidence[] }[];
  readonly notSupported: readonly { readonly text: string; readonly evidence: readonly Evidence[] }[];
}

export interface ThreadMessage {
  readonly id: string;
  readonly authorType: 'USER' | 'AI';
  readonly authorName: string;
  readonly body: string;
  readonly assessment: ThreadMessageAssessment | null;
  readonly createdAt: string;
}

export interface Thread {
  readonly id: string;
  readonly runId: string;
  readonly setupCode: string;
  readonly anchor: Anchor;
  readonly status: ThreadStatus;
  readonly messages: readonly ThreadMessage[];
  readonly conclusion: string | null;
  readonly aiConclusion: { readonly assessment: AiAssessment; readonly summary: string } | null;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface ThreadCounts {
  readonly AWAITING_AI: number;
  readonly AI_REPLIED: number;
  readonly RESOLVED: number;
}

export interface ThreadSearchCriteria {
  runId?: string | null;
  setupCode?: string | null;
  /** Một trạng thái hoặc nhiều trạng thái phân tách bằng dấu phẩy (ví dụ `AWAITING_AI,AI_REPLIED`). */
  status?: string | null;
  /** Chỉ lấy luồng cập nhật trong N ngày gần nhất. */
  days?: number | null;
  page?: number;
  size?: number;
}

export interface Note {
  readonly id: string;
  readonly setupCode: string;
  readonly conclusion: string;
  readonly sourceThreadId: string | null;
  readonly createdAt: string;
  readonly mine: boolean;
}
