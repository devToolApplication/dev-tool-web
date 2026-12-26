import type { ActivatedRouteSnapshot, RouterStateSnapshot } from '@angular/router';
import { describe, expect, it, vi } from 'vitest';
import type { HasUnsavedChanges } from './unsaved-changes.guard';
import { unsavedChangesGuard } from './unsaved-changes.guard';

describe('unsavedChangesGuard', () => {
  it('asks the component to confirm only when changes are present', async () => {
    const component: HasUnsavedChanges = {
      hasUnsavedChanges: vi.fn().mockReturnValue(true),
      confirmLeave: vi.fn().mockResolvedValue(false),
    };
    const route = {} as ActivatedRouteSnapshot;
    const state = {} as RouterStateSnapshot;

    await expect(unsavedChangesGuard(component, route, state, state)).resolves.toBe(false);
    expect(component.confirmLeave).toHaveBeenCalledOnce();

    component.hasUnsavedChanges = vi.fn().mockReturnValue(false);
    expect(unsavedChangesGuard(component, route, state, state)).toBe(true);
    expect(component.confirmLeave).toHaveBeenCalledOnce();
  });
});
