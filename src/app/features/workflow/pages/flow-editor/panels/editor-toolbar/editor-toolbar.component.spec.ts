import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { describe, expect, it } from 'vitest';
import { WorkflowModule } from '../../../../workflow.module';
import { EditorToolbarComponent } from './editor-toolbar.component';

describe('EditorToolbarComponent', () => {
  let fixture: ComponentFixture<EditorToolbarComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [WorkflowModule] }).compileComponents();
    fixture = TestBed.createComponent(EditorToolbarComponent);
  });

  it('emits toolbar actions and disables editing actions in read-only mode', () => {
    fixture.componentRef.setInput('editable', true);
    fixture.componentRef.setInput('canSave', true);
    fixture.componentRef.setInput('canPublish', true);
    const actions: string[] = [];
    fixture.componentInstance.undo.subscribe(() => actions.push('undo'));
    fixture.componentInstance.save.subscribe(() => actions.push('save'));
    fixture.detectChanges();

    const buttons = (fixture.nativeElement as HTMLElement).querySelectorAll('app-button button');
    buttons[0]?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    buttons[2]?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(actions).toEqual(['undo', 'save']);

    fixture.componentRef.setInput('editable', false);
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).not.toContain('Lưu nháp');
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Xem file BPMN');
  });

  it('opens the BPMN XML dialog', () => {
    fixture.componentRef.setInput('xml', '<definitions />');
    fixture.componentRef.setInput('showXml', true);
    fixture.detectChanges();

    expect((fixture.nativeElement as HTMLElement).querySelector('app-dialog')).not.toBeNull();
    expect((fixture.nativeElement as HTMLElement).querySelector('app-copyable-text')).not.toBeNull();
  });

  it('uses labelled icon-only undo, discard, and XML actions in compact mode', () => {
    fixture.componentRef.setInput('editable', true);
    fixture.componentRef.setInput('canSave', true);
    fixture.componentRef.setInput('canPublish', true);
    fixture.componentRef.setInput('compactActions', true);
    fixture.detectChanges();

    const buttons = fixture.debugElement.queryAll(By.css('app-button'))
      .map((element) => element.componentInstance as { iconOnly: boolean; ariaLabel?: string; tooltip?: string; label?: string });
    expect(buttons.slice(0, 2).map((button) => [button.iconOnly, button.ariaLabel, button.tooltip])).toEqual([
      [true, 'workflow.editor.undo', 'workflow.editor.undo'],
      [true, 'workflow.editor.discard', 'workflow.editor.discard'],
    ]);
    expect(buttons[2]?.iconOnly).toBe(false);
    expect(buttons[3]).toMatchObject({ iconOnly: true, ariaLabel: 'workflow.editor.xml', tooltip: 'workflow.editor.xml' });
    expect(buttons[4]?.iconOnly).toBe(false);
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Lưu nháp');
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Phát hành');
  });
});
