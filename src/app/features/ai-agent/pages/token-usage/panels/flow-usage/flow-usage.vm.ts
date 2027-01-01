import type { BpmnElementMarker, BpmnElementOverlay } from '@shared/ui/patterns/bpmn-editor/bpmn-editor.adapter';
import type { StepRow } from '../../../../models/token-usage.model';

export interface DiagramDecorations {
  readonly markers: readonly BpmnElementMarker[];
  readonly overlays: readonly BpmnElementOverlay[];
}

export function diagramDecorations(_rows: readonly StepRow[]): DiagramDecorations {
  throw new Error('not implemented');
}
