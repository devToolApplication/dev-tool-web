import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PermissionService } from '@core/auth/permission.service';
import { GenreApiService } from '../../api/genre-api.service';
import { Decided, ProposalApiService, toProposalRow } from '../../api/proposal-api.service';
import type { ProposalRow } from '../../models/proposal.model';
import { NovelTranslateModule } from '../../novel-translate.module';
import { ProposalStore } from '../../stores/proposal.store';
import { dom } from '../../testing/dom';
import { ProposalsTabComponent } from './proposals-tab.component';

const row = (id: string, extra: object = {}): ProposalRow =>
  toProposalRow({
    id,
    type: 'TERM',
    action: 'UPDATE',
    value: { original: '庇护所', translated: 'hầm trú ẩn', aliases: [] },
    before: { original: '庇护所', translated: 'nơi trú ẩn', aliases: [] },
    reason: 'Bản dịch dùng từ này từ chương 1',
    chapters: [17, 18],
    status: 'PENDING',
    ...extra,
  })!;
const rows = [
  row('p1'),
  row('p2', {
    type: 'ADDRESS',
    action: 'ADD',
    fromChapter: 24,
    before: undefined,
    value: { speaker: 'Tô Ma', listener: 'Trần Mặc', selfTerm: 'tao', addressTerm: 'mày' },
  }),
];

function setup(
  options: { canWrite?: boolean; decide?: () => unknown; pending?: ProposalRow[] } = {},
) {
  const api = {
    list: vi.fn((_novel: string, status: string) =>
      of(status === 'PENDING' ? (options.pending ?? rows) : [row('p3', { status: 'REJECTED' })]),
    ),
    decide: vi.fn(
      options.decide ?? (() => of<Decided>({ done: 1, skipped: [{ id: 'p2', reason: 'STALE' }] })),
    ),
  };
  TestBed.resetTestingModule();
  TestBed.configureTestingModule({
    imports: [NovelTranslateModule],
    providers: [
      ProposalStore,
      { provide: ProposalApiService, useValue: api },
      { provide: GenreApiService, useValue: { list: () => of([]) } },
      { provide: PermissionService, useValue: { has: () => options.canWrite ?? true } },
    ],
  });
  TestBed.inject(ProposalStore).load('n1');
  const fixture = TestBed.createComponent(ProposalsTabComponent);
  fixture.componentRef.setInput('novelId', 'n1');
  const view = dom(fixture);
  view.settle();
  const boxes = () =>
    Array.from(document.body.querySelectorAll<HTMLInputElement>('.tbl__cell--select input'));
  // Bố cục điện thoại của bảng không có ô chọn cả trang: tick từng dòng như người dùng.
  const tickAll = () => {
    for (const id of rows.map((_, i) => i)) {
      boxes()[id]!.click();
      view.settle();
    }
  };
  return { api, fixture, view, tickAll };
}

describe('ProposalsTabComponent', () => {
  afterEach(() => {
    document.body.innerHTML = '';
  });

  it('shows before and after, the kind of change and the chapters', () => {
    const { view } = setup();
    for (const text of [
      '庇护所',
      'nơi trú ẩn',
      'hầm trú ẩn',
      'Sửa lỗi',
      'Tô Ma → Trần Mặc',
      'tao – mày',
      'Đổi từ chương 24',
      'Chương 17–18',
    ]) {
      expect(view.text()).toContain(text);
    }
  });

  it('shows a style proposal by the free-form item name', () => {
    const style = row('p-style', {
      type: 'STYLE',
      action: 'UPDATE',
      value: { name: 'Thông báo trò chơi', content: 'Câu ngắn và rõ.' },
      before: { name: 'Thông báo trò chơi', content: 'Câu dài.' },
      fromChapter: 500,
    });
    const { view } = setup({ pending: [style] });

    expect(view.text()).toContain('Thông báo trò chơi');
    expect(view.text()).toContain('Câu dài.');
    expect(view.text()).toContain('Câu ngắn và rõ.');
  });

  it('offers only the five supported type filters and keeps other types in all', () => {
    const fact = row('p-fact', {
      type: 'FACT',
      action: 'ADD',
      before: undefined,
      value: { entityId: 'n1', field: 'setting', value: 'Harbor' },
    });
    const genre = row('p-genre', {
      type: 'GENRE',
      action: 'ADD',
      before: undefined,
      value: { genreId: 'g1' },
    });
    const { fixture } = setup({ pending: [fact, genre] });
    const component = fixture.componentInstance as unknown as {
      typeOptions: () => { value: string }[];
      rows: () => ProposalRow[];
    };

    expect(component.typeOptions().map((option) => option.value)).toEqual([
      '',
      'TERM',
      'ADDRESS',
      'RELATION',
      'STYLE',
    ]);
    expect(component.rows().map((proposal) => proposal.id)).toEqual(['p-fact', 'p-genre']);
  });

  it('applies the selected ones, reports the skipped ones and reloads', () => {
    const { api, view, tickAll } = setup();
    tickAll();
    view.click('Áp dụng 2 mục');
    expect(api.decide).toHaveBeenCalledWith('n1', ['p1', 'p2'], 'APPLY');
    expect(view.text()).toContain('Đã áp dụng 1 đề xuất.');
    expect(view.text()).toContain('1 mục đã đổi sau khi đề xuất');
    expect(api.list).toHaveBeenCalledTimes(2);
  });

  it('passes edited values when applying a proposal', () => {
    const { api, view } = setup({ pending: [row('p1')] });
    document.body.querySelector<HTMLInputElement>('.tbl__cell--select input')!.click();
    view.settle();
    expect(view.buttons('Sửa rồi nhận')).toHaveLength(1);
    view.click('Sửa rồi nhận');

    const input = document.body.querySelector<HTMLInputElement>('input:not([type="checkbox"])');
    expect(input).not.toBeNull();
    input!.value = 'nơi trú ẩn an toàn';
    input!.dispatchEvent(new Event('input'));
    view.settle();
    view.click('Nhận');

    expect(api.decide).toHaveBeenCalledWith('n1', ['p1'], 'APPLY', {
      p1: { translated: 'nơi trú ẩn an toàn' },
    });
  });

  it('keeps the selection when the call fails', () => {
    const { view, tickAll } = setup({ decide: () => throwError(() => new Error('x')) });
    tickAll();
    view.click('Bỏ 2 mục');
    expect(view.buttons('Bỏ 2 mục')).toHaveLength(1);
  });

  it('lists what was handled, without a selection', () => {
    const { api, view } = setup();
    view.click('Đã xử lý');
    expect(api.list).toHaveBeenCalledWith('n1', 'HANDLED');
    expect(view.text()).toContain('Đã bỏ');
    expect(document.body.querySelector('.tbl__cell--select input')).toBeNull();
  });

  it('offers no action without config write', () => {
    const { view } = setup({ canWrite: false });
    expect(document.body.querySelector('.tbl__cell--select input')).toBeNull();
    expect(view.buttons('Áp dụng')).toHaveLength(0);
  });
});
