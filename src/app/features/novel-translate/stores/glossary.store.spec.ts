import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { GlossaryApiService } from '../api/glossary-api.service';
import type { GlossaryEntryRow, GlossaryEntryStatus } from '../models/glossary-entry.model';
import { GlossaryStore } from './glossary.store';

const row = (id: string, status: GlossaryEntryStatus): GlossaryEntryRow => ({ id, original: id, translated: id, aliases: [], type: 'term', status });

function setup(api: Partial<Record<keyof GlossaryApiService, unknown>>) {
  TestBed.configureTestingModule({ providers: [GlossaryStore, { provide: GlossaryApiService, useValue: api }] });
  return { store: TestBed.inject(GlossaryStore) };
}

describe('GlossaryStore', () => {
  it("approve() updates only the matching row's status, leaving other rows unchanged", () => {
    const { store } = setup({
      list: vi.fn().mockReturnValue(of([row('g1', 'PROPOSED'), row('g2', 'PROPOSED')])),
      approve: vi.fn().mockReturnValue(of(row('g1', 'APPROVED'))),
    });
    store.load('n1');
    store.approve('n1', 'g1');
    expect(store.rows().find((r) => r.id === 'g1')?.status).toBe('APPROVED');
    expect(store.rows().find((r) => r.id === 'g2')?.status).toBe('PROPOSED');
  });
});
