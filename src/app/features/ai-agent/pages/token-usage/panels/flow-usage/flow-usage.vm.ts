import type {
  BpmnElementMarker,
  BpmnElementOverlay,
} from '@shared/ui/patterns/bpmn-editor/bpmn-editor.adapter';
import type { StepRow } from '../../../../models/token-usage.model';

export interface DiagramDecorations {
  readonly markers: readonly BpmnElementMarker[];
  readonly overlays: readonly BpmnElementOverlay[];
}

function formatTokens(value: number): string {
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1).replace('.', ',')} tr`;
  if (value >= 1_000) return `${Math.round(value / 1_000)} N`;
  return String(value);
}

export function diagramDecorations(
  rows: readonly StepRow[],
  missingLabel = 'chưa có',
): DiagramDecorations {
  const maximum = Math.max(0, ...rows.map((row) => row.total));
  const markers: BpmnElementMarker[] = [];
  const overlays: BpmnElementOverlay[] = rows.map((row) => {
    if (row.total <= 0) return { id: row.stepKey, label: missingLabel };

    const marker =
      row.total === maximum && maximum > 0 ? 'app-token-node--top' : 'app-token-node--used';
    markers.push({ id: row.stepKey, marker });
    return {
      id: row.stepKey,
      label: `${formatTokens(row.total)} · ${row.percent}%`,
      className: marker,
    };
  });

  return { markers, overlays };
}
