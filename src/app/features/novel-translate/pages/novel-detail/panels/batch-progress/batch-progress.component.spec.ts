import { TestBed } from '@angular/core/testing';
import { NovelTranslateModule } from '../../../../novel-translate.module';
import { BatchProgressComponent } from './batch-progress.component';

const batch = {
  batchId: 'b1',
  kind: 'TRANSLATE',
  total: 1,
  counts: { WAITING: 0, RUNNING: 1, DONE: 0, NEEDS_LOOK: 0, CANCELLED: 0 },
  running: { chapterId: 'c1', position: 1, step: 'QA' },
  needsLook: [],
};

describe('BatchProgressComponent', () => {
  const setup = (running: Record<string, unknown>) => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ imports: [NovelTranslateModule] });
    const fixture = TestBed.createComponent(BatchProgressComponent);
    fixture.componentRef.setInput('batch', { ...batch, running });
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  };

  it('shows the workflow block name in place of the fixed step label', () => {
    const host = setup({ ...batch.running, stepName: 'Review block' });

    expect(host.textContent).toContain('Review block');
    expect(host.textContent).not.toContain('novelTranslate.batch.step.QA');
  });

  it('keeps the fixed step label for legacy batch data', () => {
    const host = setup(batch.running);

    expect(host.textContent).toContain('đang chấm QA');
  });

  it.each(['MEANING', 'STYLE'])('shows %s in the QA step group', (step) => {
    const host = setup({ ...batch.running, step });

    expect(host.textContent).toContain('đang chấm QA');
  });

  it('shows TERMS as the terms and summary step', () => {
    const host = setup({ ...batch.running, step: 'TERMS' });

    expect(host.textContent).toContain('đang làm Thuật ngữ và tóm tắt');
  });

  it('shows the waiting state, step, and retry time for the running chapter', () => {
    const host = setup({
      ...batch.running,
      stepName: 'Chấm',
      waiting: {
        stepName: 'Chấm',
        reason: 'AI_RETRY',
        until: '2030-01-02T14:30:00.000Z',
      },
    });

    expect(host.textContent).toContain('Đang chờ thử lại');
    expect(host.textContent).toContain('Chấm');
    expect(host.textContent).toContain('14:30');
  });

  it('shows the waiting state without a time when no retry time is scheduled', () => {
    const host = setup({
      ...batch.running,
      waiting: { stepName: 'Dịch', reason: 'MODEL_UNAVAILABLE', until: null },
    });

    expect(host.textContent).toContain('Chờ model');
    expect(host.textContent).toContain('Dịch');
    expect(host.textContent).not.toContain('thử lại lúc');
  });
});
