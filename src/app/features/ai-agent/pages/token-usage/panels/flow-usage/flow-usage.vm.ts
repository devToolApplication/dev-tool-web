import type {
  BpmnElementMarker,
  BpmnElementOverlay,
} from '@shared/ui/patterns/bpmn-editor/bpmn-editor.adapter';
import type { StepRow } from '../../../../models/token-usage.model';
import type { AppLanguage } from '@core/i18n/i18n.service';
import { formatCompactTokens, formatTokenCount } from '../../../../models/token-usage.format';

export interface DiagramDecorations {
  readonly markers: readonly BpmnElementMarker[];
  readonly overlays: readonly BpmnElementOverlay[];
}

export function diagramDecorations(
  rows: readonly StepRow[],
  missingLabel = 'chưa có',
  language: AppLanguage = 'vi',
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
      label: `${formatCompactTokens(row.total, language)} · ${formatTokenCount(row.percent, language)}%`,
      className: marker,
    };
  });

  return { markers, overlays };
}
