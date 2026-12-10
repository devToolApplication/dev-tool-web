import { describe, expect, it } from 'vitest';
import { render } from '../../../testing/render';
import { ExperimentNotesComponent } from './experiment-notes.component';

describe('ExperimentNotesComponent', () => {
  it('hiện nội dung các ghi chú theo dòng thời gian', () => {
    const { el } = render(ExperimentNotesComponent, { notes: [{ at: '2026-12-01T00:00:00Z', text: 'Thử khung H4' }, { at: '2026-12-02T00:00:00Z', text: 'Bỏ filter volume' }] });
    expect(el.textContent).toContain('Thử khung H4');
    expect(el.textContent).toContain('Bỏ filter volume');
  });
  it('chưa có ghi chú → vẫn dựng khung, không lỗi', () => {
    expect(render(ExperimentNotesComponent, { notes: [] }).el.querySelector('section')).not.toBeNull();
  });
});
