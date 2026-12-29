import { ComponentFixture, TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import type { BlockGroupVm } from '../../flow-editor.vm';
import { WorkflowModule } from '../../../../workflow.module';
import { BlockPaletteComponent } from './block-palette.component';

const groups: readonly BlockGroupVm[] = [{
  name: 'Dùng AI',
  entries: [{ block: 'summary', kind: 'task', name: 'Tóm tắt chương', description: 'Tóm tắt.', group: 'Dùng AI', icon: 'pi pi-list', disabled: false }],
}];

describe('BlockPaletteComponent', () => {
  let fixture: ComponentFixture<BlockPaletteComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [WorkflowModule],
    }).compileComponents();
    fixture = TestBed.createComponent(BlockPaletteComponent);
  });

  it('renders compact icon rows and reveals descriptions on hover or keyboard focus', () => {
    fixture.componentRef.setInput('groups', groups);
    const picks: Array<{ block: string; event: Event }> = [];
    fixture.componentInstance.pick.subscribe((value) => picks.push(value));
    fixture.detectChanges();

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Khối có sẵn');
    expect(text).toContain('Tóm tắt chương');
    expect(text).not.toContain('workflow.');
    const appButton = (fixture.nativeElement as HTMLElement).querySelector('app-button');
    const button = appButton?.querySelector('button');
    expect(appButton?.getAttribute('title')).toBe('Tóm tắt.');
    expect((fixture.nativeElement as HTMLElement).querySelector('.palette__tooltip')?.textContent).toContain('Tóm tắt.');
    button?.dispatchEvent(new MouseEvent('click', { bubbles: true }));

    expect(picks).toHaveLength(1);
    expect(picks[0]?.block).toBe('summary');
    expect(picks[0]?.event).toBeInstanceOf(Event);
  });

  it('dims and prevents picking a disabled wait block', () => {
    fixture.componentRef.setInput('groups', [{
      name: 'Điều khiển',
      entries: [{ block: 'wait', kind: 'wait', name: 'Chờ model', description: 'Chờ.', group: 'Điều khiển', icon: 'pi pi-clock', disabled: true }],
    }]);
    const picks: Array<{ block: string; event: Event }> = [];
    fixture.componentInstance.pick.subscribe((value) => picks.push(value));
    fixture.detectChanges();

    const element = fixture.nativeElement as HTMLElement;
    const button = element.querySelector('app-button button') as HTMLButtonElement;
    expect(button.disabled).toBe(true);
    fixture.componentInstance.onPick({ ...groups[0]!.entries[0]!, disabled: true }, new Event('click', { cancelable: true }));
    expect(picks).toEqual([]);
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
