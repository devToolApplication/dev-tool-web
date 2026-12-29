import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { describe, expect, it } from 'vitest';
import { DEMO_ROLES } from '../../../../api/demo/demo-catalog';
import { WorkflowModule } from '../../../../workflow.module';
import { ModelPickerComponent } from './model-picker.component';

describe('ModelPickerComponent', () => {
  let fixture: ComponentFixture<ModelPickerComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [WorkflowModule],
    }).compileComponents();
    fixture = TestBed.createComponent(ModelPickerComponent);
  });

  it('uses the shared select for model roles and emits a selected role', () => {
    fixture.componentRef.setInput('roles', DEMO_ROLES);
    fixture.componentRef.setInput('selected', 'fast');
    fixture.componentRef.setInput('fallback', 'translate');
    const selected: string[] = [];
    fixture.componentInstance.selectedChange.subscribe((value) => selected.push(value));
    fixture.detectChanges();

    const element = fixture.nativeElement as HTMLElement;
    const select = fixture.debugElement.query(By.css('app-select')).componentInstance as {
      selectedLabel: string;
      selectOption(value: string): void;
    };
    expect(select.selectedLabel).toBe('Model nhanh');
    expect(element.querySelectorAll('app-select')).toHaveLength(1);
    expect(element.querySelector('app-input-text')).toBeNull();
    expect(element.textContent).toContain('Model');
    expect((fixture.nativeElement as HTMLElement).textContent).not.toContain('workflow.');
    select.selectOption('review');
    expect(selected).toEqual(['review']);
  });

  it('shows an empty state when there are no roles', () => {
    fixture.componentRef.setInput('roles', []);
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Chưa có vai trò AI.');
  });

  it('keeps a removed selected role visible with a warning', () => {
    fixture.componentRef.setInput('roles', DEMO_ROLES);
    fixture.componentRef.setInput('selected', 'removed-role');
    fixture.detectChanges();

    expect((fixture.nativeElement as HTMLElement).textContent).toContain('removed-role');
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Vai trò AI này không còn trong danh sách.');
  });

  it('disables role changes in read-only mode', () => {
    fixture.componentRef.setInput('roles', DEMO_ROLES);
    fixture.componentRef.setInput('readOnly', true);
    const selected: string[] = [];
    fixture.componentInstance.selectedChange.subscribe((value) => selected.push(value));
    fixture.detectChanges();

    const element = fixture.nativeElement as HTMLElement;
    const select = fixture.debugElement.query(By.css('app-select')).componentInstance as {
      selectOption(value: string): void;
    };
    expect((element.querySelector('app-select button') as HTMLButtonElement).disabled).toBe(true);
    select.selectOption('review');
    fixture.componentInstance.onSelect('review');
    expect(selected).toEqual([]);
  });
});
