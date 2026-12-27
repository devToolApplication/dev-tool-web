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
});
