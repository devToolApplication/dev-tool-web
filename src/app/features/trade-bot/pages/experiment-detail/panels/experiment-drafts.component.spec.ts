import { describe, expect, it } from 'vitest';
import { render } from '../../../testing/render';
import { ExperimentDraftsComponent } from './experiment-drafts.component';

describe('ExperimentDraftsComponent', () => {
  it('mỗi bản nháp một liên kết tới setup', () => {
    const { el } = render(ExperimentDraftsComponent, { drafts: [{ code: 'AI_1', version: 1 }, { code: 'AI_2', version: 3 }] });
    const links = el.querySelectorAll('li a');
    expect(links.length).toBe(2);
    expect(links[1].textContent).toContain('AI_2@v3');
    expect(links[0].getAttribute('href')).toContain('AI_1');
  });
  it('chưa có bản nháp → báo trống', () => {
    const { el } = render(ExperimentDraftsComponent, { drafts: [] });
    expect(el.querySelector('.empty')).not.toBeNull();
    expect(el.querySelectorAll('li').length).toBe(0);
  });
});
