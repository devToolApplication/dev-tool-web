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

export type GlossaryChangeAction = 'CREATE' | 'UPDATE' | 'APPROVE' | 'DELETE' | 'RESTORE';
export type GlossaryChangeSource = 'EXTRACT' | 'MANUAL' | 'BULK' | 'REVIEW';

export interface GlossaryTermFields {
  readonly translated?: string;
  readonly aliases?: readonly string[];
  readonly type?: string;
  readonly status?: GlossaryEntryStatus;
}

export interface GlossaryChangeRow {
  readonly id: string;
  readonly at: string;
  readonly actor: string;
  readonly action: GlossaryChangeAction;
  readonly before: GlossaryTermFields;
  readonly after: GlossaryTermFields;
  readonly source: { readonly kind: GlossaryChangeSource; readonly chapters: readonly number[] };
  readonly reason: string;
}
