import type { GlossaryChangeRow } from '../../models/glossary-entry.model';

export interface HistoryItem {
  readonly id: string;
  readonly heading: string;
  readonly changes: readonly string[];
  readonly notes: readonly string[];
}

const PREFIX = 'novelTranslate.history.';

const pad = (n: number) => String(n).padStart(2, '0');
function when(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : `${pad(d.getDate())}/${pad(d.getMonth() + 1)} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function changeLines(row: GlossaryChangeRow, t: (key: string) => string): string[] {
  const { before, after } = row;
  const value = (field: 'translated' | 'status' | 'type', raw: string) =>
    field === 'status'
      ? t('novelTranslate.glossary.status.' + raw)
      : field === 'type'
        ? t('novelTranslate.context.terms.types.' + raw)
        : raw;
  const lines = (['translated', 'status', 'type'] as const).flatMap((field) => {
    const next = after[field];
    if (next === undefined) return [];
    const previous = before[field];
    const arrow = previous === undefined ? value(field, next) : `${value(field, previous)} → ${value(field, next)}`;
    return [`${t(PREFIX + 'field.' + field)}: ${arrow}`];
  });
  const was = before.aliases ?? [];
  const is = after.aliases;
  if (is) {
    const added = is.filter((a) => !was.includes(a));
    const removed = was.filter((a) => !is.includes(a));
    if (added.length) lines.push(`${t(PREFIX + 'aliasAdded')} ${added.join(', ')}`);
    if (removed.length) lines.push(`${t(PREFIX + 'aliasRemoved')} ${removed.join(', ')}`);
  }
  return lines;
}

function noteLines(row: GlossaryChangeRow, t: (key: string) => string): string[] {
  const { kind, chapters } = row.source;
  const source = [t(PREFIX + 'source.' + kind), chapters.join(', ')].filter(Boolean).join(' ');
  const label = kind === 'EXTRACT' ? 'evidence' : kind === 'REVIEW' ? 'aiReason' : 'reason';
  return row.reason ? [source, `${t(PREFIX + label)}: ${row.reason}`] : [source];
}

export function toHistoryItem(row: GlossaryChangeRow, t: (key: string) => string): HistoryItem {
  return {
    id: row.id,
    heading: [t(PREFIX + 'action.' + row.action), row.actor, when(row.at)].filter(Boolean).join(' · '),
    changes: changeLines(row, t),
    notes: noteLines(row, t),
  };
}
