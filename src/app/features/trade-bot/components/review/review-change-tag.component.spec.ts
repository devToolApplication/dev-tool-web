import { describe, expect, it, vi } from 'vitest';
import { render } from '../../testing/render';
import { ReviewChangeTagComponent } from './review-change-tag.component';

describe('ReviewChangeTagComponent', () => {
  it('mỗi trạng thái có nhãn riêng (NEW / EDITED / UNCHANGED)', () => {
    const t = (change: string) => render(ReviewChangeTagComponent, { change }).el.textContent?.trim();
    expect(new Set([t('NEW'), t('EDITED'), t('UNCHANGED')]).size).toBe(3);
  });
});
