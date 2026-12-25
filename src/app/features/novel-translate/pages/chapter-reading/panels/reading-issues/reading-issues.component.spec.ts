import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { vi } from 'vitest';
import { PermissionService } from '@core/auth/permission.service';
import { ReviewApiService } from '../../../../api/review-api.service';
import { ReadingIssuesComponent } from './reading-issues.component';
import { NovelTranslateModule } from '../../../../novel-translate.module';

const reading = {
  title: 'Chương 1: Tên',
  state: 'QA_PASSED',
  running: false,
  approval: null,
  prevChapterId: null,
  nextChapterId: '2.html',
  segments: [{ id: 's1', source: 'a', translated: 'một', issues: [] }],
  otherIssues: [],
  notes: [],
};

describe('ReadingIssuesComponent', () => {
  const setup = (overrides: Record<string, unknown> = {}) => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ imports: [NovelTranslateModule] });
    const fixture = TestBed.createComponent(ReadingIssuesComponent);
    for (const [key, value] of Object.entries({
      ...{ reading, novelId: 'n', chapterId: 'c' },
      ...overrides,
    })) {
      fixture.componentRef.setInput(key, value);
    }
    fixture.detectChanges();
    return { fixture, host: fixture.nativeElement as HTMLElement };
  };

  it('chỉ thành bảng trượt khi được mở', () => {
    expect(setup().host.querySelector('.nt-panel--open')).toBeNull();
    expect(setup({ open: true }).host.querySelector('.nt-panel--open')).not.toBeNull();
  });

  it('folds orphan finished notes and can dismiss one after opening them', () => {
    const api = { dismissNote: vi.fn(() => of(undefined)) };
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      imports: [NovelTranslateModule],
      providers: [
        { provide: ReviewApiService, useValue: api },
        { provide: PermissionService, useValue: { has: () => true } },
      ],
    });
    const fixture = TestBed.createComponent(ReadingIssuesComponent);
    fixture.componentRef.setInput('reading', {
      ...reading,
      notes: [
        { id: 'orphan-1', segmentId: 'gone', text: 'done one', followed: true, status: 'SENT' },
        { id: 'n2', segmentId: 'gone', text: 'done two', followed: true, status: 'SENT' },
        { id: 'n3', segmentId: 'gone', text: 'still open', followed: false, status: 'SENT' },
      ],
    });
    fixture.componentRef.setInput('novelId', 'n1');
    fixture.componentRef.setInput('chapterId', '000001');
    fixture.componentRef.setInput('canExecute', true);
    fixture.detectChanges();
    const host = fixture.nativeElement as HTMLElement;
    const button = (label: string) =>
      Array.from(host.querySelectorAll('button')).find((candidate) =>
        candidate.textContent?.trim().startsWith(label),
      );
    const changed = vi.fn();
    fixture.componentInstance.changed.subscribe(changed);

    expect(host.textContent).toContain('still open');
    expect(host.textContent).toContain('2 ghi chú đã xong');
    expect(host.textContent).not.toContain('done one');
    button('2 ghi chú đã xong')?.click();
    fixture.detectChanges();
    expect(host.textContent).toContain('done one');
    button('Bỏ')?.click();
    fixture.detectChanges();
    expect(api.dismissNote).toHaveBeenCalledWith('n1', '000001', 'orphan-1');
    expect(changed).toHaveBeenCalledOnce();
  });
});
