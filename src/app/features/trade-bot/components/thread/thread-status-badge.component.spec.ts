import { describe, expect, it, vi } from 'vitest';
import { render } from '../../testing/render';
import { ThreadStatusBadgeComponent } from './thread-status-badge.component';

describe('ThreadStatusBadgeComponent', () => {
  it('mỗi trạng thái luồng có nhãn riêng', () => {
    const t = (status: string) => render(ThreadStatusBadgeComponent, { status }).el.textContent?.trim();
    expect(new Set([t('AWAITING_AI'), t('AI_REPLIED'), t('RESOLVED')]).size).toBe(3);
  });
});
