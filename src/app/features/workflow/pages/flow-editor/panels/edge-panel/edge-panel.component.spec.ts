import { ComponentFixture, TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import type { EdgePanelVm } from '../../flow-editor.vm';
import { WorkflowModule } from '../../../../workflow.module';
import { EdgePanelComponent } from './edge-panel.component';

describe('EdgePanelComponent', () => {
  let fixture: ComponentFixture<EdgePanelComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [WorkflowModule] }).compileComponents();
    fixture = TestBed.createComponent(EdgePanelComponent);
  });

  it('renders the destination as text and emits expression changes and removal', () => {
    fixture.componentRef.setInput('vm', {
      edgeId: 'pass', fromName: 'Kiểm tra', targetName: 'Ghi ngữ cảnh',
      condition: 'result == "pass"', isDefault: false, order: 1, expression: true, errorMessage: null,
    } satisfies EdgePanelVm);
    const changes: Array<{ edgeId: string; condition: string }> = [];
    const removed: string[] = [];
    fixture.componentInstance.conditionChange.subscribe((value) => changes.push(value));
    fixture.componentInstance.removed.subscribe((value) => removed.push(value));
    fixture.detectChanges();

    const element = fixture.nativeElement as HTMLElement;
    const input = element.querySelector('input');
    expect(element.textContent).toContain('Từ “Kiểm tra”');
    expect(element.textContent).toContain('Đến “Ghi ngữ cảnh”');
    expect(element.querySelector('app-select')).toBeNull();
    expect(input?.value).toBe('result == "pass"');
    if (input) {
      input.value = 'result == "fail"';
      input.dispatchEvent(new Event('input'));
    }
    fixture.componentInstance.remove();

    expect(changes).toEqual([{ edgeId: 'pass', condition: 'result == "fail"' }]);
    expect(removed).toEqual(['pass']);
  });

  it('shows a default route as non-editable and shows no destination selector', () => {
    fixture.componentRef.setInput('vm', {
      edgeId: 'fallback', fromName: 'Rẽ nhánh', targetName: 'Còn lượt sửa?',
      condition: null, isDefault: true, order: 3, expression: true, errorMessage: null,
    } satisfies EdgePanelVm);
    fixture.detectChanges();

    const element = fixture.nativeElement as HTMLElement;
    expect(element.textContent).toContain('Còn lại');
    expect(element.querySelector('input')).toBeNull();
    expect(element.querySelector('app-select')).toBeNull();
  });

  it('keeps route details visible and removes edit actions in read-only mode', () => {
    fixture.componentRef.setInput('readOnly', true);
    fixture.componentRef.setInput('vm', {
      edgeId: 'pass', fromName: 'Kiểm tra', targetName: 'Xong', condition: 'result == "done"',
      isDefault: false, order: 1, expression: true, errorMessage: null,
    } satisfies EdgePanelVm);
    fixture.detectChanges();

    const element = fixture.nativeElement as HTMLElement;
    expect(element.textContent).toContain('Đến “Xong”');
    expect(element.querySelector('app-button[variant="destructive-outline"]')).toBeNull();
    const input = element.querySelector('input') as HTMLInputElement;
    expect(input.disabled).toBe(true);
    fixture.componentInstance.onConditionChange('pass', 'result == "fail"');
    fixture.componentInstance.remove();
    expect(input.value).toBe('result == "done"');
  });
});
