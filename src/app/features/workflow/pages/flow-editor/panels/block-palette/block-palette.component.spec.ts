import { ComponentFixture, TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import type { PaletteEntryVm } from '../../flow-editor.vm';
import { WorkflowModule } from '../../../../workflow.module';
import { BlockPaletteComponent } from './block-palette.component';

const groups = [{
  name: 'Dịch',
  entries: [{ block: 'summary', kind: 'task', name: 'Tóm tắt chương', description: 'Tóm tắt.', group: 'Dịch' } satisfies PaletteEntryVm],
}];

describe('BlockPaletteComponent', () => {
  let fixture: ComponentFixture<BlockPaletteComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [WorkflowModule],
    }).compileComponents();
    fixture = TestBed.createComponent(BlockPaletteComponent);
  });

  it('renders input groups and emits the chosen block with its event', () => {
    fixture.componentRef.setInput('groups', groups);
    const picks: Array<{ block: string; event: Event }> = [];
    fixture.componentInstance.pick.subscribe((value) => picks.push(value));
    fixture.detectChanges();

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Khối có sẵn');
    expect(text).toContain('Tóm tắt chương');
    expect(text).not.toContain('workflow.');
    (fixture.nativeElement as HTMLElement).querySelector('app-button button')?.dispatchEvent(new MouseEvent('click', { bubbles: true }));

    expect(picks).toHaveLength(1);
    expect(picks[0]?.block).toBe('summary');
    expect(picks[0]?.event).toBeInstanceOf(Event);
  });

  it('emits query changes and renders an empty state without groups', () => {
    fixture.componentRef.setInput('groups', []);
    const queries: string[] = [];
    fixture.componentInstance.queryChange.subscribe((value) => queries.push(value));
    fixture.detectChanges();

    const input = (fixture.nativeElement as HTMLElement).querySelector('app-input-text input');
    expect(input?.getAttribute('aria-label')).toBeTruthy();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Không tìm thấy khối phù hợp.');
    fixture.componentInstance.onQueryChange('summary');
    expect(queries).toEqual(['summary']);
  });

  it('emits the dragstart event so the editor can suppress native dragging', () => {
    fixture.componentRef.setInput('groups', groups);
    const picks: Array<{ block: string; event: Event }> = [];
    fixture.componentInstance.pick.subscribe((value) => picks.push(value));
    fixture.detectChanges();
    const event = new Event('dragstart', { bubbles: true, cancelable: true });

    (fixture.nativeElement as HTMLElement).querySelector('app-button button')?.dispatchEvent(event);

    expect(picks).toHaveLength(1);
    expect(picks[0]?.block).toBe('summary');
    expect(picks[0]?.event).toBe(event);
  });
});
