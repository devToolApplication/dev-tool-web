import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { PermissionService } from '@core/auth/permission.service';
import { ReviewApiService } from '../../api/review-api.service';
import type { ReviewNote } from '../../models/reading.model';
import { NovelTranslateModule } from '../../novel-translate.module';
import { SentenceNotesComponent } from './sentence-notes.component';

const note = (id: string, text: string, followed: boolean): ReviewNote => ({
  id,
  segmentId: 's1',
  quote: null,
  text,
  author: 'reviewer',
  status: followed ? 'SENT' : 'UNSENT',
  followed,
});

function setup(notes: readonly ReviewNote[], editable = true) {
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
  const fixture = TestBed.createComponent(SentenceNotesComponent);
  fixture.componentRef.setInput('novelId', 'n1');
  fixture.componentRef.setInput('chapterId', '000001');
  fixture.componentRef.setInput('notes', notes);
  fixture.componentRef.setInput('editable', editable);
  fixture.componentRef.setInput('canAdd', false);
  fixture.detectChanges();
  const host = fixture.nativeElement as HTMLElement;
  const button = (label: string) =>
    Array.from(host.querySelectorAll('button')).find((candidate) =>
      candidate.textContent?.trim().startsWith(label),
    );
  return { api, fixture, host, button };
}

describe('SentenceNotesComponent', () => {
  it('folds followed notes and opens them on demand', () => {
    const { fixture, host, button } = setup([
      note('n1', 'done one', true),
      note('n2', 'done two', true),
      note('n3', 'still open', false),
    ]);

    expect(host.textContent).toContain('still open');
    expect(host.textContent).not.toContain('done one');
    expect(host.textContent).not.toContain('done two');
    expect(host.textContent).toContain('2 ghi chú đã xong');

    button('2 ghi chú đã xong')?.click();
    fixture.detectChanges();
    expect(host.textContent).toContain('done one');
    expect(host.textContent).toContain('done two');
  });

  it('dismisses an expanded finished note and emits changed', () => {
    const { api, fixture, host, button } = setup([note('n2', 'done note', true)]);
    const changed = vi.fn();
    fixture.componentInstance.changed.subscribe(changed);

    button('1 ghi chú đã xong')?.click();
    fixture.detectChanges();
    button('Bỏ')?.click();
    fixture.detectChanges();

    expect(api.dismissNote).toHaveBeenCalledWith('n1', '000001', 'n2');
    expect(changed).toHaveBeenCalledOnce();
  });

  it('does not offer dismissal without edit permission', () => {
    const { fixture, host, button } = setup([note('n2', 'done note', true)], false);

    expect(button('1 ghi chú đã xong')).toBeDefined();
    button('1 ghi chú đã xong')?.click();
    fixture.detectChanges();
    expect(host.textContent).toContain('done note');
    expect(button('Bỏ')).toBeUndefined();
  });
});
