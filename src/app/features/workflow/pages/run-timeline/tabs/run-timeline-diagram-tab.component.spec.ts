import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { WorkflowModule } from '../../../workflow.module';
import { RunTimelineDiagramTabComponent } from './run-timeline-diagram-tab.component';

describe('RunTimelineDiagramTabComponent', () => {
  it('keeps the warning visible when XML is unavailable', () => {
    TestBed.configureTestingModule({ imports: [WorkflowModule] });
    const fixture = TestBed.createComponent(RunTimelineDiagramTabComponent);
    fixture.componentRef.setInput('xml', '');
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Không tải được sơ đồ phiên bản này');
    expect(fixture.nativeElement.querySelector('app-bpmn-editor')).toBeNull();
  });
});
