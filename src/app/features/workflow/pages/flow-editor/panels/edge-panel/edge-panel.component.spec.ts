import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { describe, expect, it } from 'vitest';
import type { EdgePanelVm } from '../../flow-editor.vm';
import { WorkflowModule } from '../../../../workflow.module';
import { EdgePanelComponent } from './edge-panel.component';

describe('EdgePanelComponent', () => {
  let fixture: ComponentFixture<EdgePanelComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [WorkflowModule],
    }).compileComponents();
    fixture = TestBed.createComponent(EdgePanelComponent);
  });

  it('renders available conditions and emits selection and remove actions', () => {
    const vm: EdgePanelVm = {
      edgeId: 'pass',
      fromName: 'Kiểm tra',
      conditions: [{ value: 'pass', label: 'Đạt' }, { value: 'fail', label: 'Chưa đạt' }],
      selected: 'pass',
      targets: [{ value: 'done', label: 'Xong' }, { value: 'stop', label: 'Dừng' }],
      targetId: 'done',
    };
    fixture.componentRef.setInput('vm', vm);
    const changes: Array<{ edgeId: string; when: string }> = [];
    const removed: string[] = [];
    const targets: Array<{ edgeId: string; targetId: string }> = [];
    fixture.componentInstance.whenChange.subscribe((value) => changes.push(value));
    fixture.componentInstance.removed.subscribe((value) => removed.push(value));
    fixture.componentInstance.target.subscribe((value) => targets.push(value));
    fixture.detectChanges();

    const element = fixture.nativeElement as HTMLElement;
    expect(element.textContent).toContain('Đường đi');
    expect(element.textContent).toContain('Từ “Kiểm tra”');
    expect(element.textContent).toContain('Đi tới');
    expect(element.querySelectorAll('app-select')).toHaveLength(1);
    expect(element.textContent).not.toContain('workflow.');
    (fixture.nativeElement as HTMLElement).querySelectorAll('app-button button')[1]?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    (fixture.debugElement.query(By.css('app-select')).componentInstance as { selectOption(value: string): void }).selectOption('stop');
    fixture.componentInstance.remove();

    expect(changes).toEqual([{ edgeId: 'pass', when: 'fail' }]);
    expect(removed).toEqual(['pass']);
    expect(targets).toEqual([{ edgeId: 'pass', targetId: 'stop' }]);
  });

  it('renders an empty state without editable conditions', () => {
    fixture.componentRef.setInput('vm', null);
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Chọn một đường đi để chỉnh.');
  });

  it('omits conditions when the selected edge has none', () => {
    fixture.componentRef.setInput('vm', {
      edgeId: 'edge', fromName: 'Bắt đầu', conditions: [], selected: null,
      targets: [{ value: 'task', label: 'Việc mới' }], targetId: 'task',
    } satisfies EdgePanelVm);
    fixture.detectChanges();

    const element = fixture.nativeElement as HTMLElement;
    expect(element.textContent).toContain('Đường đi');
    expect(element.textContent).toContain('Đi tới');
    expect(element.textContent).not.toContain('Khi nào đi theo đường này?');
    expect(element.textContent).not.toContain('workflow.');
  });

  it('keeps route details visible and removes edit actions in read-only mode', () => {
    fixture.componentRef.setInput('readOnly', true);
    fixture.componentRef.setInput('vm', {
      edgeId: 'pass', fromName: 'Kiểm tra', conditions: [{ value: 'done', label: 'Xong' }], selected: 'done',
      targets: [{ value: 'done', label: 'Xong' }], targetId: 'done',
    } satisfies EdgePanelVm);
    fixture.detectChanges();

    const element = fixture.nativeElement as HTMLElement;
    expect(element.textContent).toContain('Từ “Kiểm tra”');
    expect(element.querySelector('app-button[variant="destructive-outline"]')).toBeNull();
    expect((fixture.debugElement.query(By.css('app-select')).componentInstance as { disabled: boolean }).disabled).toBe(true);
  });
});
