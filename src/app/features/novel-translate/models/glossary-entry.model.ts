export type GlossaryEntryStatus = 'PROPOSED' | 'APPROVED' | 'LOCKED' | 'DEPRECATED';

export interface GlossaryEntryRow {
  readonly id: string;
  readonly original: string;
  readonly translated: string;
  readonly aliases: readonly string[];
  /** person, place, organization, item, creature, skill hoặc term. */
  readonly type: string;
  readonly status: GlossaryEntryStatus;
}
