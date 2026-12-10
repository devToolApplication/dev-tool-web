import { describe, expect, it, vi } from 'vitest';
import type { ActivatedRouteSnapshot, RouterStateSnapshot } from '@angular/router';
import { unsavedChangesGuard } from './unsaved-changes.guard';

const run = (c: { hasUnsavedChanges: () => boolean; confirmLeave: () => Promise<boolean> }) =>
  unsavedChangesGuard(c, {} as ActivatedRouteSnapshot, {} as RouterStateSnapshot, {} as RouterStateSnapshot);

describe('unsavedChangesGuard', () => {
  it('không có thay đổi → cho rời, không hỏi', () => {
    const confirmLeave = vi.fn();
    expect(run({ hasUnsavedChanges: () => false, confirmLeave })).toBe(true);
    expect(confirmLeave).not.toHaveBeenCalled();
  });
  it('còn thay đổi → trả kết quả của hộp xác nhận', async () => {
    expect(await run({ hasUnsavedChanges: () => true, confirmLeave: () => Promise.resolve(false) })).toBe(false);
    expect(await run({ hasUnsavedChanges: () => true, confirmLeave: () => Promise.resolve(true) })).toBe(true);
  });
});
