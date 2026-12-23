export type ProposalType = 'TERM' | 'ADDRESS' | 'RELATION' | 'FACT' | 'GENRE' | 'STYLE';
export const PROPOSAL_TYPES: readonly ProposalType[] = ['TERM', 'ADDRESS', 'RELATION', 'FACT', 'GENRE', 'STYLE'];
export type ProposalStatus = 'PENDING' | 'APPLIED' | 'REJECTED' | 'STALE';
export type ProposalValue = Readonly<Record<string, string>>;

export interface ProposalRow {
  readonly id: string;
  readonly type: ProposalType;
  readonly action: 'ADD' | 'UPDATE' | 'DELETE';
  readonly fromChapter?: number;
  readonly value: ProposalValue;
  readonly before?: ProposalValue;
  readonly reason: string;
  readonly chapters: readonly number[];
  readonly status: ProposalStatus;
}

/** Tên dòng đang bị đổi và giá trị của nó, để hiện "cũ → mới". */
export function describeProposal(
  p: ProposalRow,
  names: { genre: (id: string) => string; styleField: (field: string) => string; event: string },
): { title: string; before: string; after: string } {
  const text = (v: ProposalValue | undefined): string => {
    if (!v) return '';
    switch (p.type) {
      case 'TERM':
        return v['aliases'] ? `${v['translated']} (${v['aliases']})` : (v['translated'] ?? '');
      case 'ADDRESS':
        return [v['selfTerm'], v['addressTerm']].filter(Boolean).join(' – ');
      case 'RELATION':
        return [v['type'], v['note']].filter(Boolean).join(', ');
      case 'GENRE':
        return names.genre(v['genreId'] ?? '');
      default:
        return v['value'] ?? '';
    }
  };
  const v = p.value;
  const title = {
    TERM: () => v['original'] ?? '',
    ADDRESS: () => `${v['speaker']} → ${v['listener'] || '…'}`,
    RELATION: () => `${v['characterA']} – ${v['characterB']}`,
    FACT: () => (v['field']?.startsWith('event:') ? `${names.event} · ${v['entityId']}` : `${v['entityId']} · ${v['field']}`),
    GENRE: () => names.genre(v['genreId'] ?? ''),
    STYLE: () => names.styleField(v['field'] ?? ''),
  }[p.type]();
  return {
    title,
    // Thêm mới mà đè lên dòng đang có thì cũng hiện cái đang có.
    before: p.type === 'GENRE' ? (p.action === 'DELETE' ? text(p.value) : '') : text(p.before),
    after: p.action === 'DELETE' ? '' : p.type === 'GENRE' ? '' : text(p.value),
  };
}
