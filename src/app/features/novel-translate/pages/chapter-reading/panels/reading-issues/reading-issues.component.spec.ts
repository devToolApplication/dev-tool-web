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
    const api = {
      addNote: vi.fn(() => of(undefined)),
      updateNote: vi.fn(() => of(undefined)),
      deleteNote: vi.fn(() => of(undefined)),
      dismissNote: vi.fn(() => of(undefined)),
    };
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      imports: [NovelTranslateModule],
      providers: [
        { provide: ReviewApiService, useValue: api },
        { provide: PermissionService, useValue: { has: () => false } },
      ],
    });
    const fixture = TestBed.createComponent(ReadingIssuesComponent);
    for (const [key, value] of Object.entries({
      ...{ reading, novelId: 'n', chapterId: 'c' },
      ...overrides,
    })) {
      fixture.componentRef.setInput(key, value);
    }
    fixture.detectChanges();
    return { api, fixture, host: fixture.nativeElement as HTMLElement };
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

  it('renders sentence note text as a focusable button and selects its sentence', () => {
    const fixture = setup({
      reading: {
        ...reading,
        notes: [
          {
            id: 'note-1',
            segmentId: 's1',
            quote: null,
            text: 'sentence note',
            author: 'reviewer',
            status: 'UNSENT',
          },
        ],
      },
    }).fixture;
    const selected = vi.fn();
    fixture.componentInstance.segmentSelect.subscribe(selected);
    const noteText = (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>(
      '.nt-note__text',
    )!;

    expect(noteText.getAttribute('role')).toBe('button');
    expect(noteText.tabIndex).toBe(0);
    noteText.click();
    noteText.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    noteText.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true }));

    expect(selected).toHaveBeenCalledTimes(3);
    expect(selected).toHaveBeenNthCalledWith(1, 's1');
    expect(selected).toHaveBeenNthCalledWith(2, 's1');
    expect(selected).toHaveBeenNthCalledWith(3, 's1');
  });

  it('does not jump from note controls or an orphan note', () => {
    const { api, fixture } = setup({
      reading: {
        ...reading,
        notes: [
          {
            id: 'note-1',
            segmentId: 's1',
            quote: null,
            text: 'sentence note',
            author: 'reviewer',
            status: 'UNSENT',
          },
          {
            id: 'orphan-1',
            segmentId: 'missing',
            quote: null,
            text: 'orphan note',
            author: 'reviewer',
            status: 'UNSENT',
          },
        ],
      },
      active: 's1',
      canExecute: true,
    });
    const selected = vi.fn();
    fixture.componentInstance.segmentSelect.subscribe(selected);
    const host = fixture.nativeElement as HTMLElement;
    const button = (label: string) =>
      Array.from(host.querySelectorAll('button')).find((candidate) =>
        candidate.textContent?.trim().startsWith(label),
      );

    button('Sửa')?.click();
    fixture.detectChanges();
    host.querySelector('textarea')?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    button('Lưu')?.click();
    fixture.detectChanges();
    button('Xoá')?.click();
    fixture.detectChanges();
    button('Sửa')?.click();
    fixture.detectChanges();
    button('Huỷ')?.click();
    fixture.detectChanges();
    button('Ghi chú')?.click();
    fixture.detectChanges();
    host.querySelector('textarea')?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    button('Huỷ')?.click();
    fixture.detectChanges();
    const orphanText = Array.from(host.querySelectorAll<HTMLElement>('.nt-note__text')).find(
      (element) => element.textContent?.trim() === 'orphan note',
    )!;
    expect(orphanText.tagName).toBe('SPAN');
    expect(orphanText.classList).not.toContain('nt-note__text--jumpable');
    orphanText.click();
    orphanText.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));

    expect(selected).not.toHaveBeenCalled();
    expect(api.updateNote).toHaveBeenCalledOnce();
    expect(api.deleteNote).toHaveBeenCalledOnce();
    expect(api.addNote).not.toHaveBeenCalled();
  });
});
