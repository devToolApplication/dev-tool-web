import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { NovelTranslateModule } from '../../../../novel-translate.module';
import { RunHistoryComponent } from './run-history.component';
import type { ChapterRun } from '../../../../models/chapter-run.model';
import { provideSharedTesting } from '@shared/testing/shared-test.providers';

const run: ChapterRun = {
  runId: 'r1',
  flowKey: 'translation.chapter',
  version: 3,
  status: 'DONE',
  reason: 'COMPLETED',
  createdAt: '2026-12-30T10:00:00Z',
  finishedAt: '2026-12-30T10:02:00Z',
  waitingReason: null,
  waitingUntil: null,
};

describe('RunHistoryComponent', () => {
  it('shows cancel only for a running run when execution permission is present', async () => {
    TestBed.configureTestingModule({
      imports: [NovelTranslateModule],
      providers: provideSharedTesting(),
    });
    const fixture = TestBed.createComponent(RunHistoryComponent);
    fixture.componentRef.setInput('open', true);
    fixture.componentRef.setInput('canExecute', true);
    fixture.componentRef.setInput('runs', [{ ...run, status: 'RUNNING', finishedAt: null }]);
    fixture.detectChanges();
    await fixture.whenStable();

    const cancelButton = Array.from(document.body.querySelectorAll<HTMLButtonElement>('app-button button')).find(
      (candidate) => candidate.textContent?.includes('Huỷ'),
    );
    expect(cancelButton).toBeDefined();

    const cancelled: string[] = [];
    fixture.componentInstance.cancelRun.subscribe(
      (value) => cancelled.push(value.runId),
    );
    cancelButton?.click();
    expect(cancelled).toEqual(['r1']);
    fixture.destroy();
  });

  it('does not show cancel for completed runs or without execution permission', async () => {
    TestBed.configureTestingModule({
      imports: [NovelTranslateModule],
      providers: provideSharedTesting(),
    });
    const fixture = TestBed.createComponent(RunHistoryComponent);
    fixture.componentRef.setInput('open', true);
    fixture.componentRef.setInput('canExecute', true);
    fixture.componentRef.setInput('runs', [run]);
    fixture.detectChanges();
    await fixture.whenStable();
    expect(document.body.textContent).not.toContain('Huỷ');

    fixture.componentRef.setInput('canExecute', false);
    fixture.componentRef.setInput('runs', [{ ...run, status: 'RUNNING', finishedAt: null }]);
    fixture.detectChanges();
    expect(document.body.textContent).not.toContain('Huỷ');
    fixture.destroy();
  });

  it('shows runs and emits the selected timeline', async () => {
    TestBed.configureTestingModule({
      imports: [NovelTranslateModule],
      providers: provideSharedTesting(),
    });
    const fixture = TestBed.createComponent(RunHistoryComponent);
    fixture.componentRef.setInput('open', true);
    fixture.componentRef.setInput('runs', [run]);
    fixture.detectChanges();
    await fixture.whenStable();
    const selected: string[] = [];
    const body = document.body as HTMLElement;
    fixture.componentInstance.viewTimeline.subscribe((value) => selected.push(value.runId));

    const button = Array.from(body.querySelectorAll('app-button button')).find((candidate) =>
      candidate.textContent?.includes('Xem timeline'),
    );
    button?.dispatchEvent(new MouseEvent('click', { bubbles: true }));

    expect(body.textContent).toContain('translation.chapter');
    expect(selected).toEqual(['r1']);
    fixture.destroy();
  });

  it('exposes an empty drawer without rendering stale rows', async () => {
    TestBed.configureTestingModule({
      imports: [NovelTranslateModule],
      providers: provideSharedTesting(),
    });
    const fixture = TestBed.createComponent(RunHistoryComponent);
    fixture.componentRef.setInput('open', true);
    fixture.componentRef.setInput('runs', []);
    fixture.detectChanges();
    await fixture.whenStable();

    expect(document.body.textContent).toContain('Chưa có lần chạy');
    expect(document.body.textContent).not.toContain('translation.chapter');
    fixture.destroy();
  });

  it('shows the translated failure or stop reason for each run', async () => {
    TestBed.configureTestingModule({
      imports: [NovelTranslateModule],
      providers: provideSharedTesting(),
    });
    const fixture = TestBed.createComponent(RunHistoryComponent);
    fixture.componentRef.setInput('open', true);
    fixture.componentRef.setInput('runs', [
      { ...run, runId: 'stopped', status: 'STOPPED', reason: 'FLOW_STOP' },
      { ...run, runId: 'failed', status: 'FAILED', reason: 'AI_TIMEOUT' },
    ]);
    fixture.detectChanges();
    await fixture.whenStable();

    expect(document.body.textContent).toContain('Luồng đã dừng');
    expect(document.body.textContent).toContain('AI hết thời gian chờ');
    expect(document.body.textContent).not.toContain('FLOW_STOP');
    expect(document.body.textContent).not.toContain('AI_TIMEOUT');
    fixture.destroy();
  });
  it('names each run by what it did and falls back to the flow key', async () => {
    TestBed.configureTestingModule({ imports: [NovelTranslateModule], providers: provideSharedTesting() });
    const fixture = TestBed.createComponent(RunHistoryComponent);
    fixture.componentRef.setInput('open', true);
    fixture.componentRef.setInput('runs', [
      { ...run, runId: 'a', kind: 'TRANSLATE' },
      { ...run, runId: 'b', kind: 'REMEMBER' },
      { ...run, runId: 'c', kind: 'FIX' },
      { ...run, runId: 'd' },
    ]);
    fixture.detectChanges();
    await fixture.whenStable();

    const titles = Array.from(document.body.querySelectorAll('.nt-run-history__heading strong')).map(
      (title) => title.textContent?.trim(),
    );
    expect(titles).toEqual(['Dịch chương', 'Ghi nhớ ngữ cảnh', 'Sửa lỗi', 'translation.chapter']);
    fixture.destroy();
  });

  it('labels CHECK, CHECK_FIX, and AUDIT runs', async () => {
    TestBed.configureTestingModule({ imports: [NovelTranslateModule], providers: provideSharedTesting() });
    const fixture = TestBed.createComponent(RunHistoryComponent);
    fixture.componentRef.setInput('open', true);
    fixture.componentRef.setInput('runs', [
      { ...run, runId: 'check', kind: 'CHECK' },
      { ...run, runId: 'check-fix', kind: 'CHECK_FIX' },
      { ...run, runId: 'audit', kind: 'AUDIT' },
    ]);
    fixture.detectChanges();
    await fixture.whenStable();

    const titles = Array.from(document.body.querySelectorAll('.nt-run-history__heading strong')).map(
      (title) => title.textContent?.trim(),
    );
    expect(titles).toEqual(['Soát ngữ cảnh', 'Sửa sau khi soát', 'Kiểm định']);
    fixture.destroy();
  });
});
