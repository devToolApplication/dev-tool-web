import { ChangeDetectionStrategy, Component, input, output, signal, viewChild } from '@angular/core';
import type { BpmnElementMarker, BpmnElementOverlay } from '@shared/ui/patterns/bpmn-editor/bpmn-editor.adapter';
import { BpmnEditorComponent } from '@shared/ui/patterns/bpmn-editor/bpmn-editor.component';

@Component({
  selector: 'wf-run-timeline-diagram-tab',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './run-timeline-diagram-tab.component.html',
  styleUrl: './run-timeline-diagram-tab.component.css',
})
export class RunTimelineDiagramTabComponent {
  readonly xml = input.required<string>();
  readonly markers = input<readonly BpmnElementMarker[]>([]);
  readonly overlays = input<readonly BpmnElementOverlay[]>([]);
  readonly failed = output<void>();

  protected readonly diagram = viewChild<BpmnEditorComponent>('diagram');
  protected readonly importFailed = signal(false);
  protected readonly legend = [
    { key: 'done', label: 'workflow.runs.stepState.DONE', variant: 'success' as const },
    { key: 'failed', label: 'workflow.runs.stepState.FAILED', variant: 'danger' as const },
    { key: 'waiting', label: 'workflow.runs.stepState.WAITING', variant: 'warning' as const },
    { key: 'running', label: 'workflow.runs.stepState.RUNNING', variant: 'info' as const },
  ];

  onFailed(): void {
    this.importFailed.set(true);
    this.failed.emit();
  }
}
