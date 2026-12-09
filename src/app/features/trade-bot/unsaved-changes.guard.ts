import type { CanDeactivateFn } from '@angular/router';

export interface HasUnsavedChanges {
  hasUnsavedChanges(): boolean;
  confirmLeave(): Promise<boolean>;
}

/** Rời trang khi còn thay đổi chưa lưu thì hỏi xác nhận. */
export const unsavedChangesGuard: CanDeactivateFn<HasUnsavedChanges> = (component) =>
  component.hasUnsavedChanges() ? component.confirmLeave() : true;
