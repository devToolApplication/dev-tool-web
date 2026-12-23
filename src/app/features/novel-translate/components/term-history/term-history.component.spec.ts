import { TestBed } from '@angular/core/testing';
import { Observable, of, throwError } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { GlossaryApiService } from '../../api/glossary-api.service';
import type { GlossaryChangeRow, GlossaryEntryRow } from '../../models/glossary-entry.model';
import { NovelTranslateModule } from '../../novel-translate.module';
import { dom } from '../../testing/dom';
import { TermHistoryComponent } from './term-history.component';

const term: GlossaryEntryRow = { id: 'g1', original: '庇护所', translated: 'hầm trú ẩn', aliases: [], type: 'item', status: 'APPROVED' };
const change = (extra: Partial<GlossaryChangeRow>): GlossaryChangeRow => ({
  id: 'c',
  at: '2026-12-23T10:00:00Z',
  actor: 'AI',
  action: 'CREATE',
  before: {},
  after: {},
  source: { kind: 'EXTRACT', chapters: [1] },
  reason: '',
  ...extra,
});

function setup(history: () => Observable<GlossaryChangeRow[]>) {
  const api = { history: vi.fn(history) };
  TestBed.resetTestingModule();
  TestBed.configureTestingModule({ imports: [NovelTranslateModule], providers: [{ provide: GlossaryApiService, useValue: api }] });
  const fixture = TestBed.createComponent(TermHistoryComponent);
  fixture.componentRef.setInput('novelId', 'n1');
  fixture.componentRef.setInput('entry', term);
  const page = dom(fixture);
  page.settle();
  page.settle();
  return { api, fixture, ...page };
}

describe('TermHistoryComponent', () => {
  it('lists changes newest first with old and new, who and why', () => {
    const { text, api } = setup(() =>
      of([
        change({ id: 'c2', actor: 'admin', action: 'UPDATE', before: { translated: 'nơi trú ẩn' }, after: { translated: 'hầm trú ẩn' }, source: { kind: 'REVIEW', chapters: [17, 18] }, reason: 'thống nhất' }),
        change({ id: 'c1', after: { translated: 'nơi trú ẩn' }, reason: '苏摩站在庇护所门口' }),
      ]),
    );
    expect(api.history).toHaveBeenCalledWith('n1', 'g1');
    const shown = text();
    expect(shown).toContain('Bản dịch: nơi trú ẩn → hầm trú ẩn');
    expect(shown).toContain('Sửa · admin · ');
    expect(shown).toContain('Áp dụng đề xuất soát chương 17, 18');
    expect(shown).toContain('Lý do AI nêu: thống nhất');
    expect(shown).toContain('Căn cứ: 苏摩站在庇护所门口');
    expect(shown.indexOf('Sửa · admin')).toBeLessThan(shown.indexOf('Tạo · AI'));
  });

  it('says nothing was recorded for an older term', () => {
    const { text } = setup(() => of([]));
    expect(text()).toContain('Chưa có thay đổi nào được ghi lại.');
    expect(text()).toContain('Thay đổi trước ngày bật tính năng không được ghi lại.');
  });

  it('says when the history cannot be loaded', () => {
    expect(setup(() => throwError(() => new Error('x'))).text()).toContain('Không tải được lịch sử.');
  });
});
