import type { WorkflowRunDto } from '@core/integrations/workflow-run-history/workflow-run-history.dto';

export const TRANSLATION_RUN_KINDS = [
  'TRANSLATE',
  'FIX',
  'REMEMBER',
  'CHECK',
  'CHECK_FIX',
  'AUDIT',
] as const;

export type TranslationRunKind = (typeof TRANSLATION_RUN_KINDS)[number];

export interface ChapterRun extends WorkflowRunDto {
  readonly kind?: TranslationRunKind;
}
