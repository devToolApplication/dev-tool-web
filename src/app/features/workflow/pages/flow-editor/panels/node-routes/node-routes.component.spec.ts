import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { describe, expect, it } from 'vitest';
import type { NodeRoutesVm } from '../../flow-editor.vm';
import { WorkflowModule } from '../../../../workflow.module';
import { NodeRoutesComponent } from './node-routes.component';

describe('NodeRoutesComponent', () => {
  let fixture: ComponentFixture<NodeRoutesComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [WorkflowModule] }).compileComponents();
    fixture = TestBed.createComponent(NodeRoutesComponent);
  });

  it('edits expressions, inserts variables, reorders routes, and marks one fallback', () => {
    const vm: NodeRoutesVm = {
      branch: true,
      rows: [
        { edgeId: 'pass', targetName: 'Ghi ngữ cảnh', condition: 'result == "pass"', isDefault: false, order: 1, legacyWhen: null, errorMessage: null },
        { edgeId: 'fallback', targetName: 'Còn lượt sửa?', condition: null, isDefault: true, order: 2, legacyWhen: null, errorMessage: null },
      ],
      preset: [{ edgeId: 'pass', condition: 'result == "pass"', isDefault: false }],
      roundsGateId: null,
      roundsValue: null,
    };
    fixture.componentRef.setInput('vm', vm);
    const conditions: Array<{ edgeId: string; condition: string }> = [];
    const defaults: string[] = [];
    const orders: Array<readonly { edgeId: string; order: number }[]> = [];
    const presets: Array<readonly { edgeId: string; condition: string | null; isDefault: boolean }[]> = [];
    fixture.componentInstance.conditionChange.subscribe((value) => conditions.push(value));
    fixture.componentInstance.defaultChange.subscribe((value) => defaults.push(value));
    fixture.componentInstance.orderChange.subscribe((value) => orders.push(value));
    fixture.componentInstance.presetChange.subscribe((value) => presets.push(value));
    fixture.detectChanges();

    const element = fixture.nativeElement as HTMLElement;
    const input = element.querySelector('#wf-expression-pass') as HTMLInputElement | null;
    expect(element.textContent).toContain('Ghi ngữ cảnh');
    expect(element.textContent).toContain('Còn lượt sửa?');
    expect(element.textContent).not.toContain('{name}');
    expect(element.querySelectorAll('app-select')).toHaveLength(1);
    expect(element.querySelectorAll('app-input-text input')).toHaveLength(2);
    expect(element.textContent).toContain('result');
    expect(element.textContent).toContain('round');
    expect(element.textContent).not.toContain('score');
    expect(element.textContent).not.toContain('error');

    if (input) {
      input.focus();
      input.setSelectionRange(input.value.length, input.value.length);
      fixture.componentInstance.insertVariable('pass', 'round');
    }
    fixture.componentInstance.move('pass', 1);
    fixture.componentInstance.setDefault('pass');
    (fixture.debugElement.query(By.css('app-select')).componentInstance as { selectOption(value: string): void })
      .selectOption('outcomes');

    expect(conditions).toEqual([{ edgeId: 'pass', condition: 'result == "pass"round' }]);
    expect(defaults).toEqual(['pass']);
    expect(orders[0]).toEqual([{ edgeId: 'pass', order: 2 }, { edgeId: 'fallback', order: 1 }]);
    expect(presets).toEqual([vm.preset]);
  });

  it('shows expression errors beneath the correct route and disables controls in read-only mode', () => {
    fixture.componentRef.setInput('readOnly', true);
    fixture.componentRef.setInput('vm', {
      branch: true,
      rows: [{ edgeId: 'pass', targetName: 'Ghi ngữ cảnh', condition: 'result ==', isDefault: false, order: 1, legacyWhen: null, errorMessage: 'Biểu thức sai.' }],
      preset: [],
      roundsGateId: null,
      roundsValue: null,
    } satisfies NodeRoutesVm);
    fixture.detectChanges();
    const changes: Array<{ edgeId: string; condition: string }> = [];
    fixture.componentInstance.conditionChange.subscribe((value) => changes.push(value));
    fixture.componentInstance.onConditionChange('pass', 'result == "pass"');
    fixture.componentInstance.insertVariable('pass', 'round');
    fixture.componentInstance.setDefault('pass');

    const element = fixture.nativeElement as HTMLElement;
    expect(element.textContent).toContain('Biểu thức sai.');
    expect((element.querySelector('#wf-expression-pass') as HTMLInputElement).disabled).toBe(true);
    expect(Array.from(element.querySelectorAll('app-button button')).every((button) => (button as HTMLButtonElement).disabled)).toBe(true);
    expect(changes).toEqual([]);
  });

  it('keeps bounded rounds controls without branch destination selectors', () => {
    fixture.componentRef.setInput('vm', {
      branch: false,
      rows: [],
      preset: [],
      roundsGateId: 'rounds',
      roundsValue: 5,
    } satisfies NodeRoutesVm);
    fixture.detectChanges();

    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelectorAll('app-select')).toHaveLength(0);
    expect(element.querySelectorAll('app-button')).toHaveLength(2);
  });
});
