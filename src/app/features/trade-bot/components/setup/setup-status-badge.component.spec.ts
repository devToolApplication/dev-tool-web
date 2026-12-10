import { describe, expect, it, vi } from 'vitest';
import { render } from '../../testing/render';
import { SetupStatusBadgeComponent } from './setup-status-badge.component';

describe('SetupStatusBadgeComponent', () => {
  it('mỗi trạng thái setup có nhãn riêng', () => {
    const t = (status: string) => render(SetupStatusBadgeComponent, { status }).el.textContent?.trim();
    expect(new Set([t('DRAFT'), t('APPROVED'), t('DISABLED')]).size).toBe(3);
  });
});
