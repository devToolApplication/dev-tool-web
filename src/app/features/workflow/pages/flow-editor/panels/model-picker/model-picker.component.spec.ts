import { ComponentFixture, TestBed } from '@angular/core/testing';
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

  it('shows selected and fallback roles first and emits a selected role', () => {
    fixture.componentRef.setInput('roles', DEMO_ROLES);
    fixture.componentRef.setInput('selected', 'fast');
    fixture.componentRef.setInput('fallback', 'translate');
    const selected: string[] = [];
    fixture.componentInstance.selectedChange.subscribe((value) => selected.push(value));
    fixture.detectChanges();

    const names = Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('app-button button'))
      .map((button) => button.textContent?.trim());
    expect(names.slice(0, 2)).toEqual(['Model nhanh', 'Model dịch']);
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('AI nào làm bước này?');
    expect((fixture.nativeElement as HTMLElement).textContent).not.toContain('workflow.');
    fixture.componentInstance.choose('review');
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
});
