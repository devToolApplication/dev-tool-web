import { TestBed } from '@angular/core/testing';
import { HttpErrorResponse } from '@angular/common/http';
import { ActivatedRoute, Router, convertToParamMap, provideRouter } from '@angular/router';
import { BehaviorSubject, Observable, Subject, of, throwError } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { PermissionService } from '@core/auth/permission.service';
import { ProposalApiService } from '../../api/proposal-api.service';
import { ReadingApiService } from '../../api/reading-api.service';
import { ReviewApiService } from '../../api/review-api.service';
import type { ChapterReading, ReviewNote } from '../../models/reading.model';
import type { ProposalRow } from '../../models/proposal.model';
import { NovelTranslateModule } from '../../novel-translate.module';
import { signal } from '@angular/core';
import { NOTIFICATION_SOCKET } from '@core/integrations/notification-socket/notification-socket';
import type { SocketStatus } from '@core/integrations/notification-socket/notification-socket';
import type { ToolEventMessage } from '@core/notifications/tool-event.model';
import { RELOAD_RETRY_DELAY_MS as REFRESH_INTERVAL_MS } from '@core/notifications/retry-reload';
import { ChapterReadingPage } from './chapter-reading.page';

const reading: ChapterReading = {
  chapterId: 'c1',
  title: 'Chương một',
  state: 'NEEDS_REVIEW',
  reason: 'QA_FAIL',
  reviewed: true,
  prevChapterId: null,
  nextChapterId: 'c2',
  segments: [
    {
      id: 's1',
      source: '甲',
      translated: 'Câu có lỗi',
      issues: [{ severity: 'MINOR', note: 'lệch giọng' }],
    },
    { id: 's2', source: '乙', translated: 'Câu ổn', issues: [] },
  ],
  otherIssues: [],
  running: false,
  notes: [],
  approval: null,
  memory: null,
  draftJobId: 'd1',
};

const note: ReviewNote = {
  id: 'k',
  segmentId: 's2',
  quote: 'ổn',
  text: 'đổi từ',
  author: 'me',
  status: 'UNSENT',
};

const socket = {
  status: signal<SocketStatus>('disconnected'),
  events$: new Subject<ToolEventMessage>(),
  reconnected$: new Subject<void>(),
};

function setup(
  get: (novelId: string, chapterId: string) => Observable<ChapterReading> = () => of(reading),
  {
    granted = ['NOVEL_TRANSLATE_EXECUTE'],
    review = {},
    proposals = [],
    chapterId = 'c1',
  }: {
    granted?: string[];
    review?: Record<string, unknown>;
    proposals?: ProposalRow[];
    chapterId?: string;
  } = {},
) {
  const reviewApi = {
    addNote: vi.fn(() => of(undefined)),
    updateNote: vi.fn(() => of(undefined)),
    deleteNote: vi.fn(() => of(undefined)),
    sendNotes: vi.fn(() => of(undefined)),
    approve: vi.fn(() => of(undefined)),
    resumeMemory: vi.fn(() => of(undefined)),
    unqueue: vi.fn(() => of(undefined)),
    ...review,
  };
  const proposalApi = { list: vi.fn(() => of(proposals)) };
  const params = new BehaviorSubject(convertToParamMap({ novelId: 'n1', chapterId }));
  const api = { get: vi.fn(get) };
  TestBed.resetTestingModule();
  TestBed.configureTestingModule({
    imports: [NovelTranslateModule],
    providers: [
      provideRouter([]),
      { provide: ReadingApiService, useValue: api },
      { provide: NOTIFICATION_SOCKET, useValue: socket },
      { provide: ReviewApiService, useValue: reviewApi },
      { provide: ProposalApiService, useValue: proposalApi },
      { provide: PermissionService, useValue: { has: (p: string) => granted.includes(p) } },
      { provide: ActivatedRoute, useValue: { paramMap: params } },
    ],
  });
  const fixture = TestBed.createComponent(ChapterReadingPage);
  fixture.detectChanges();
  const host = fixture.nativeElement as HTMLElement;
  const button = (label: string) =>
    Array.from(host.querySelectorAll('button')).find((b) =>
      b.textContent?.trim().startsWith(label),
    ) as HTMLButtonElement | undefined;
  const click = (label: string) => {
    button(label)!.click();
    fixture.detectChanges();
  };
  const type = (value: string) => {
    const area = host.querySelector('textarea')!;
    area.value = value;
    area.dispatchEvent(new Event('input'));
    fixture.detectChanges();
  };
  /** Bôi `quote` trong câu `segmentId` như người dùng kéo chuột. */
  const select = (segmentId: string, quote: string, endSegmentId = segmentId) => {
    const nodeOf = (id: string) => {
      const walker = document.createTreeWalker(
        host.querySelector(`[data-segment="${id}"]`)!,
        NodeFilter.SHOW_TEXT,
      );
      let node = walker.nextNode() as Text | null;
      while (node && !node.data.trim()) node = walker.nextNode() as Text | null;
      return node!;
    };
    fixture.componentInstance['onSelection']({
      anchorNode: nodeOf(segmentId),
      focusNode: nodeOf(endSegmentId),
      isCollapsed: false,
      toString: () => quote,
    } as unknown as Selection);
    fixture.detectChanges();
  };
  const pick = (segmentId: string) => {
    host.querySelector<HTMLElement>(`[data-segment="${segmentId}"]`)!.click();
    fixture.detectChanges();
  };
  return {
    fixture,
    api,
    reviewApi,
    proposalApi,
    params,
    host,
    button,
    click,
    type,
    select,
    pick,
    text: () => host.textContent ?? '',
  };
}

describe('ChapterReadingPage', () => {
  it('links to pending proposals for the current chapter and hides the link otherwise', () => {
    const findShortcut = (host: HTMLElement) =>
      Array.from(host.querySelectorAll('a, button')).find((element) =>
        /đề xuất/i.test(element.textContent ?? ''),
      );
    const withoutProposal = setup();
    expect(findShortcut(withoutProposal.host)).toBeUndefined();

    const proposal: ProposalRow = {
      id: 'p1',
      type: 'TERM',
      action: 'UPDATE',
      fromChapter: 1,
      value: { original: '庇护所', translated: 'hầm trú ẩn' },
      before: { original: '庇护所', translated: 'nơi trú ẩn' },
      reason: 'Chương này cần thống nhất cách dịch.',
      chapters: [1],
      status: 'PENDING',
    };
    const otherChapter = setup(() => of({ ...reading, chapterId: '1' }), {
      proposals: [{ ...proposal, fromChapter: 2 }],
      chapterId: '1',
    });
    expect(findShortcut(otherChapter.host)).toBeUndefined();

    const { host } = setup(() => of({ ...reading, chapterId: '1' }), {
      proposals: [proposal],
      chapterId: '1',
    });
    const link = findShortcut(host);

    expect(link).toBeDefined();
  });

  it('highlights only the segments with issues and explains them beside the text', () => {
    const { host, text } = setup();
    const flagged = host.querySelectorAll<HTMLElement>('.nt-flagged');
    expect(Array.from(flagged, (el) => el.textContent?.trim())).toEqual(['Câu có lỗi']);
    expect(host.querySelector('.nt-panel')!.textContent).toContain('lệch giọng');
    expect(text()).toContain('Lỗi nhẹ');
  });

  it('says why the chapter needs review and what to do', () => {
    expect(setup().text()).toContain('QA chưa đạt');
    const broken = setup(() => of({ ...reading, reason: 'TECHNICAL', reviewed: false }));
    expect(broken.host.querySelector('.nt-todo')?.textContent).toContain('bấm Dịch lại');
    expect(
      setup(() => of({ ...reading, state: 'QA_PASSED', reason: undefined })).host.querySelector(
        '.nt-todo',
      ),
    ).toBeNull();
  });

  it('shows the source text on demand', () => {
    const { fixture, text } = setup();
    expect(text()).not.toContain('甲');
    fixture.componentInstance['toggleSource']();
    fixture.detectChanges();
    expect(text()).toContain('甲');
  });

  it('says when QA has not judged this draft', () => {
    expect(setup().text()).not.toContain('chưa được QA chấm');
    expect(setup(() => of({ ...reading, reviewed: false })).text()).toContain('chưa được QA chấm');
  });

  it('shows an empty state for a chapter with no translation', () => {
    const { host } = setup(() =>
      of({
        ...reading,
        reviewed: false,
        segments: [{ id: 's1', source: '甲', translated: null, issues: [] }],
      }),
    );
    expect(host.querySelector('app-empty-state')).not.toBeNull();
  });

  it('shows the error state when loading fails', () => {
    const { host } = setup(() => throwError(() => new Error('down')));
    expect(host.querySelector('app-error-state')).not.toBeNull();
    expect(host.querySelector('app-empty-state')).toBeNull();
  });

  it('keeps a flagged sentence visible when its translation is empty', () => {
    const { host } = setup(() =>
      of({
        ...reading,
        segments: [
          {
            id: 's1',
            source: '甲',
            translated: '  ',
            issues: [{ severity: 'BLOCKER', note: 'thiếu' }],
          },
        ],
      }),
    );
    expect(host.querySelector('.nt-flagged')?.textContent).toContain('(câu này bị để trống)');
  });

  it('lists issues that point at no segment', () => {
    const { text } = setup(() =>
      of({ ...reading, otherIssues: [{ severity: 'MAJOR', note: 'thiếu một câu' }] }),
    );
    expect(text()).toContain('Lỗi vừa');
    expect(text()).toContain('thiếu một câu');
  });

  it('lets a waiting chapter be approved or taken off the queue', () => {
    const { click, button, text, reviewApi } = setup(() => of({ ...reading, queued: true }), {
      granted: ['NOVEL_TRANSLATE_EXECUTE', 'NOVEL_TRANSLATE_CONFIG_WRITE'],
    });
    expect(text()).toContain('Chương đang chờ tới lượt');
    expect(button('Duyệt chương')!.disabled).toBe(false);
    click('Huỷ xếp hàng');
    expect(reviewApi.unqueue).toHaveBeenCalledWith('n1', 'c1');
  });

  it('loads again when the chapter in the address changes', () => {
    const { fixture, api, params } = setup();
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    fixture.componentInstance['open']('c2');
    expect(navigate).toHaveBeenCalledWith(['/novel-translate/novels/n1/chapters/c2']);
    params.next(convertToParamMap({ novelId: 'n1', chapterId: 'c2' }));
    expect(api.get).toHaveBeenLastCalledWith('n1', 'c2');
  });

  it('lets a note apply to the whole novel, only for someone who may change the context', () => {
    const tick = () =>
      document.body.querySelector<HTMLInputElement>('.nt-note-form input[type="checkbox"]');
    const without = setup();
    without.pick('s2');
    without.click('Ghi chú');
    expect(tick()).toBeNull();
    without.fixture.destroy();

    const { pick, click, type, reviewApi, fixture } = setup(undefined, {
      granted: ['NOVEL_TRANSLATE_EXECUTE', 'NOVEL_TRANSLATE_CONFIG_WRITE'],
    });
    pick('s2');
    click('Ghi chú');
    type('xưng ta');
    tick()!.click();
    fixture.detectChanges();
    click('Lưu');
    expect(reviewApi.addNote).toHaveBeenCalledWith(
      'n1',
      'c1',
      expect.objectContaining({ text: 'xưng ta', applyToNovel: true }),
    );
  });

  it('attaches the highlighted words to a new note and reloads', () => {
    const { click, type, select, reviewApi, api, host } = setup();
    select('s2', 'ổn');
    click('Ghi chú đoạn đã chọn');
    type('đổi từ này');
    click('Lưu');
    expect(reviewApi.addNote).toHaveBeenCalledWith('n1', 'c1', {
      segmentId: 's2',
      quote: 'ổn',
      text: 'đổi từ này',
    });
    expect(api.get).toHaveBeenCalledTimes(2);
    expect(host.querySelector('textarea')).toBeNull();
  });

  it('ignores a selection that spans two sentences', () => {
    const { select, button } = setup();
    select('s1', 'lỗi Câu', 's2');
    expect(button('Ghi chú đoạn đã chọn')).toBeUndefined();
  });

  it('marks the quoted words, and keeps the note when the sentence no longer has them', () => {
    const notes = [note, { ...note, id: 'k2', segmentId: 's1', quote: 'chữ cũ' }];
    const { host, text } = setup(() => of({ ...reading, notes }));
    expect(Array.from(host.querySelectorAll('.nt-quoted'), (el) => el.textContent)).toEqual(['ổn']);
    expect(host.querySelector('[data-segment="s2"]')?.textContent?.trim()).toBe('Câu ổn');
    expect(text()).toContain('chữ cũ');
  });

  it('lets only unsent notes be edited or removed, and reports what the translator did', () => {
    const sent: ReviewNote = {
      ...note,
      id: 'k2',
      status: 'SENT',
      followed: false,
      qaComment: 'vẫn còn',
    };
    const only = setup(() => of({ ...reading, notes: [sent] }));
    expect(only.button('Sửa')).toBeUndefined();
    expect(only.text()).toContain('AI chưa làm theo');
    expect(only.text()).toContain('vẫn còn');
    const unsent = setup(() => of({ ...reading, notes: [note] }));
    unsent.click('Xoá');
    expect(unsent.reviewApi.deleteNote).toHaveBeenCalledWith('n1', 'c1', 'k');
  });

  it('keeps what was typed when saving fails', () => {
    const { click, type, text, host, pick } = setup(undefined, {
      review: { addNote: () => throwError(() => new Error('down')) },
    });
    pick('s2');
    click('Ghi chú');
    type('giữ lại');
    click('Lưu');
    expect(host.querySelector('textarea')!.value).toBe('giữ lại');
    expect(text()).toContain('Không lưu được ghi chú.');
  });

  it('is read only without the execute permission', () => {
    const { button, text } = setup(() => of({ ...reading, notes: [note] }), { granted: [] });
    expect(text()).toContain('đổi từ');
    expect(button('Ghi chú')).toBeUndefined();
    expect(button('Sửa')).toBeUndefined();
  });

  it('sends the unsent notes to the translator', () => {
    const { click, button, reviewApi, api } = setup(() =>
      of({ ...reading, notes: [note, { ...note, id: 'k2' }] }),
    );
    click('Gửi AI dịch lại (2)');
    expect(reviewApi.sendNotes).toHaveBeenCalledWith('n1', 'c1');
    expect(api.get).toHaveBeenCalledTimes(2);
    expect(button('Duyệt chương')).toBeUndefined();
  });

  it('shows the server error message when sending notes returns 409', () => {
    const { click, text } = setup(() => of({ ...reading, notes: [note] }), {
      review: {
        sendNotes: () =>
          throwError(
            () => new HttpErrorResponse({ status: 409, error: { errorMessage: 'A workflow is already running.' } }),
          ),
      },
    });

    click('Gửi AI dịch lại');

    expect(text()).toContain('A workflow is already running.');
  });

  it('cannot send without an unsent note or while the chapter is running', () => {
    expect(setup().button('Gửi AI dịch lại')!.disabled).toBe(true);
    expect(
      setup(() => of({ ...reading, running: true, notes: [note] })).button('Gửi AI dịch lại')!
        .disabled,
    ).toBe(true);
  });

  it('lets an admin approve, except while running or without a translation', () => {
    const admin = { granted: ['NOVEL_TRANSLATE_CONFIG_WRITE'] };
    const idle = setup(undefined, admin);
    idle.click('Duyệt chương');
    expect(idle.reviewApi.approve).toHaveBeenCalledWith('n1', 'c1', 'd1');
    expect(
      setup(() => of({ ...reading, running: true }), admin).button('Duyệt chương')!.disabled,
    ).toBe(true);
    const empty = () =>
      of({ ...reading, segments: [{ id: 's1', source: '甲', translated: null, issues: [] }] });
    expect(setup(empty, admin).button('Duyệt chương')).toBeUndefined();
  });

  it('runs the terms and summary step again when terms failed', () => {
    const { click, text, reviewApi } = setup(
      () =>
        of({
          ...reading,
          state: 'QA_PASSED',
          memory: [{ step: 'TERMS' as const, status: 'FAILED' as const }],
        }),
      { granted: ['NOVEL_TRANSLATE_EXECUTE'] },
    );
    click('Chạy lại thuật ngữ và tóm tắt');
    expect(reviewApi.resumeMemory).toHaveBeenCalledWith('n1', 'c1');
    expect(text()).not.toContain('Ghi nhớ');
  });

  it('offers no terms rerun while the chapter is running or terms are done', () => {
    const granted = { granted: ['NOVEL_TRANSLATE_EXECUTE'] };
    const busy = () =>
      of({
        ...reading,
        running: true,
        memory: [{ step: 'TERMS' as const, status: 'FAILED' as const }],
      });
    expect(setup(busy, granted).button('Chạy lại thuật ngữ và tóm tắt')).toBeUndefined();
    const finished = () =>
      of({ ...reading, memory: [{ step: 'TERMS' as const, status: 'DONE' as const }] });
    expect(setup(finished, granted).button('Chạy lại thuật ngữ và tóm tắt')).toBeUndefined();
  });

  it('says why an action was refused', () => {
    const { click, text } = setup(() => of({ ...reading, notes: [note] }), {
      review: { sendNotes: () => throwError(() => new Error('x')) },
    });
    click('Gửi AI dịch lại');
    expect(text()).toContain('Thao tác không thành công.');
  });

  it('reloads on a pipeline event without closing the note being typed, and never polls on its own', () => {
    vi.useFakeTimers();
    try {
      const { api, click, type, host, fixture, pick, button } = setup(() =>
        of({ ...reading, running: true }),
      );
      pick('s2');
      click('Ghi chú');
      type('đang gõ');
      api.get.mockClear();
      vi.advanceTimersByTime(60_000);
      expect(api.get).not.toHaveBeenCalled();
      expect(button('Làm mới')).toBeDefined();
      click('Làm mới');
      expect(api.get).toHaveBeenCalledTimes(1);
      socket.status.set('connected');
      fixture.detectChanges();
      expect(button('Làm mới')).toBeUndefined();
      socket.reconnected$.next();
      vi.advanceTimersByTime(500);
      fixture.detectChanges();
      expect(api.get).toHaveBeenCalledTimes(2);
      expect(host.querySelector('textarea')!.value).toBe('đang gõ');
    } finally {
      socket.status.set('disconnected');
      vi.useRealTimers();
    }
  });

  it('shows what the translator did with a note that came back unmet', () => {
    const { text, button } = setup(() =>
      of({ ...reading, notes: [{ ...note, followed: false, qaComment: 'vẫn còn' }] }),
    );
    expect(text()).toContain('AI chưa làm theo');
    expect(button('Sửa')).toBeDefined();
  });

  it('forgets an action that resolves after moving to another chapter', () => {
    const sending = new Subject<void>();
    const { click, params, api, text, fixture } = setup(() => of({ ...reading, notes: [note] }), {
      review: { sendNotes: () => sending },
    });
    click('Gửi AI dịch lại');
    params.next(convertToParamMap({ novelId: 'n1', chapterId: 'c2' }));
    sending.error(new Error('x'));
    fixture.detectChanges();
    expect(api.get).toHaveBeenCalledTimes(2);
    expect(text()).not.toContain('Thao tác không thành công.');
  });

  it('stops polling once the page is gone, even if an action resolves later', () => {
    vi.useFakeTimers();
    try {
      const sending = new Subject<void>();
      const { click, api, fixture } = setup(
        () => of({ ...reading, running: false, notes: [note] }),
        { review: { sendNotes: () => sending } },
      );
      click('Gửi AI dịch lại');
      fixture.destroy();
      sending.next();
      expect(api.get).toHaveBeenCalledTimes(1);
    } finally {
      vi.useRealTimers();
    }
  });

  it('retries a reload that failed right after an action', () => {
    vi.useFakeTimers();
    try {
      let calls = 0;
      const { click, api } = setup(() => {
        calls += 1;
        return calls === 2
          ? throwError(() => new Error('blip'))
          : of({ ...reading, notes: [note] });
      });
      click('Gửi AI dịch lại');
      vi.advanceTimersByTime(REFRESH_INTERVAL_MS);
      expect(api.get).toHaveBeenCalledTimes(3);
    } finally {
      vi.useRealTimers();
    }
  });

  it('đang nối kênh sự kiện: không polling khi AI đang chạy; có sự kiện pipeline thì tải lại', () => {
    vi.useFakeTimers();
    socket.status.set('connected');
    try {
      const get = setup(() => of({ ...reading, running: true })).api.get;
      get.mockClear();
      socket.events$.next({
        source: 'novel-translate-service',
        event: {
          eventId: 'e',
          type: 'translation.pipeline.changed',
          resource: { kind: 'translation.pipeline', id: 'p1' },
        },
      });
      vi.advanceTimersByTime(500);
      expect(get).toHaveBeenCalledTimes(1);
      vi.advanceTimersByTime(REFRESH_INTERVAL_MS * 5);
      expect(get).toHaveBeenCalledTimes(1);
    } finally {
      socket.status.set('disconnected');
      vi.useRealTimers();
    }
  });

  it('narrows the issue list by severity without renumbering', () => {
    const issue = (severity: 'MINOR' | 'MAJOR', note: string) => ({ severity, note });
    const { host, click } = setup(() =>
      of({
        ...reading,
        segments: [
          { id: 's1', source: 'a', translated: 'một', issues: [issue('MINOR', 'lỗi nhẹ đây')] },
          { id: 's2', source: 'b', translated: 'hai', issues: [issue('MAJOR', 'lỗi vừa đây')] },
        ],
      }),
    );
    const panel = () => host.querySelector('.nt-panel')!.textContent ?? '';
    click('Nặng/Vừa');
    expect(panel()).toContain('lỗi vừa đây');
    expect(panel()).not.toContain('lỗi nhẹ đây');
    expect(host.querySelector('.nt-item__where')!.textContent).toContain('2 ·');
    click('Nhẹ');
    expect(panel()).toContain('lỗi nhẹ đây');
    expect(panel()).not.toContain('lỗi vừa đây');
  });
});

describe('ChapterReadingPage: nhảy tới dòng lỗi', () => {
  const open = () => {
    const page = setup();
    const line = page.host.querySelector<HTMLElement>('[data-segment="s1"]')!;
    const scroll = vi.fn();
    line.scrollIntoView = scroll;
    return { ...page, line, scroll };
  };

  it('bấm số câu trong cột lỗi thì cuộn tới câu đó và tô viền', () => {
    const { host, fixture, line, scroll } = open();
    host.querySelector<HTMLButtonElement>('.nt-item__where button')!.click();
    fixture.detectChanges();

    expect(scroll).toHaveBeenCalledWith({ behavior: 'smooth', block: 'start' });
    expect(line.classList).toContain('nt-active');
  });

  it('bấm vào nội dung lỗi cũng cuộn tới câu đó, bấm lại thì cuộn lại', () => {
    const { host, fixture, scroll } = open();
    const issue = () => host.querySelector<HTMLElement>('.nt-item__issues')!;
    issue().click();
    fixture.detectChanges();
    issue().click();

    expect(scroll).toHaveBeenCalledTimes(2);
  });

  it('bấm chữ ghi chú trong cột lỗi thì cuộn tới câu chứa ghi chú', () => {
    const page = setup(() => of({ ...reading, notes: [note] }));
    const line = page.host.querySelector<HTMLElement>('[data-segment="s2"]')!;
    const scroll = vi.fn();
    line.scrollIntoView = scroll;
    page.host.querySelector<HTMLElement>('.nt-note__text')!.click();
    page.fixture.detectChanges();

    expect(scroll).toHaveBeenCalledWith({ behavior: 'smooth', block: 'start' });
    expect(line.classList).toContain('nt-active');
  });
});
