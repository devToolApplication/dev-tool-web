const PREFIX = 'tb.draft';

/** Khoá lưu nháp: `tb.draft.{runId}.{anchorKey}`. */
export const draftKey = (runId: string, anchorKey: string): string => `${PREFIX}.${runId}.${anchorKey}`;

/** Hàm thuần nhận `Storage`; mọi lỗi (đầy bộ nhớ, bị chặn, JSON hỏng) đều bị nuốt để không làm hỏng ô comment. */
export function saveDraft(storage: Pick<Storage, 'setItem' | 'removeItem'>, runId: string, anchorKey: string, body: string): boolean {
  try {
    if (body.trim() === '') storage.removeItem(draftKey(runId, anchorKey));
    else storage.setItem(draftKey(runId, anchorKey), body);
    return true;
  } catch {
    return false;
  }
}

export function loadDraft(storage: Pick<Storage, 'getItem'>, runId: string, anchorKey: string): string | null {
  try {
    return storage.getItem(draftKey(runId, anchorKey));
  } catch {
    return null;
  }
}

export function clearDraft(storage: Pick<Storage, 'removeItem'>, runId: string, anchorKey: string): void {
  try {
    storage.removeItem(draftKey(runId, anchorKey));
  } catch {
    /* bỏ qua */
  }
}
