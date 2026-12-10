import { describe, expect, it, vi } from 'vitest';
import { render } from '../../testing/render';
import { AiAssessmentComponent } from './ai-assessment.component';

const point = (text: string) => ({ text, evidence: [{ type: 'WINDOW', label: 'W2', count: null, params: { windowIndex: 2 } }] });

describe('AiAssessmentComponent', () => {
  it('hai cột ủng hộ / phản đối, mỗi điểm kèm chip bằng chứng', () => {
    const { el } = render(AiAssessmentComponent, { supporting: [point('Ổn định')], opposing: [point('Thụt vốn'), point('Ít lệnh')], runId: 'r1' });
    expect(el.querySelectorAll('section').length).toBe(2);
    expect(el.querySelectorAll('.as__col--ok li').length).toBe(1);
    expect(el.querySelectorAll('.as__col--bad li').length).toBe(2);
    expect(el.querySelectorAll('tb-evidence-chip').length).toBe(3);
  });
  it('cột trống hiện dấu —', () => {
    const { el } = render(AiAssessmentComponent, { runId: 'r1' });
    expect(el.querySelectorAll('.as__empty').length).toBe(2);
  });
  it('bấm chip bằng chứng → phát navigate', () => {
    const r = render(AiAssessmentComponent, { supporting: [point('Ổn định')], runId: 'r1' });
    const fn = vi.fn();
    r.c.navigate.subscribe(fn);
    (r.el.querySelector('tb-evidence-chip button') as HTMLElement).click();
    expect(fn).toHaveBeenCalled();
  });
});
