import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { ActivatedRoute, Router, convertToParamMap, provideRouter } from '@angular/router';
import { BehaviorSubject, Observable, of, throwError } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { TooltipComponent } from '@shared/ui/primitives/tooltip/tooltip';
import { ReadingApiService } from '../../api/reading-api.service';
import type { ChapterReading } from '../../models/reading.model';
import { NovelTranslateModule } from '../../novel-translate.module';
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
    { id: 's1', source: '甲', translated: 'Câu có lỗi', issues: [{ severity: 'MINOR', note: 'lệch giọng' }] },
    { id: 's2', source: '乙', translated: 'Câu ổn', issues: [] },
  ],
  otherIssues: [],
};

function setup(get: (novelId: string, chapterId: string) => Observable<ChapterReading> = () => of(reading)) {
  const params = new BehaviorSubject(convertToParamMap({ novelId: 'n1', chapterId: 'c1' }));
  const api = { get: vi.fn(get) };
  TestBed.resetTestingModule();
  TestBed.configureTestingModule({
    imports: [NovelTranslateModule],
    providers: [provideRouter([]), { provide: ReadingApiService, useValue: api }, { provide: ActivatedRoute, useValue: { paramMap: params } }],
  });
  const fixture = TestBed.createComponent(ChapterReadingPage);
  fixture.detectChanges();
  const host = fixture.nativeElement as HTMLElement;
  return { fixture, api, params, host, text: () => host.textContent ?? '' };
}

describe('ChapterReadingPage', () => {
  it('highlights only the segments with issues and explains them on hover or tap', () => {
    const { fixture, host } = setup();
    const flagged = host.querySelectorAll<HTMLElement>('.nt-flagged');
    expect(Array.from(flagged, (el) => el.textContent?.trim())).toEqual(['Câu có lỗi']);
    expect(flagged[0].getAttribute('tabindex')).toBe('0');
    const tooltip = fixture.debugElement.query(By.directive(TooltipComponent)).componentInstance as TooltipComponent;
    expect(tooltip.text).toBe('MINOR: lệch giọng');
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
    const { host } = setup(() => of({ ...reading, reviewed: false, segments: [{ id: 's1', source: '甲', translated: null, issues: [] }] }));
    expect(host.querySelector('app-empty-state')).not.toBeNull();
  });

  it('shows the error state when loading fails', () => {
    const { host } = setup(() => throwError(() => new Error('down')));
    expect(host.querySelector('app-error-state')).not.toBeNull();
    expect(host.querySelector('app-empty-state')).toBeNull();
  });

  it('keeps a flagged sentence visible when its translation is empty', () => {
    const { host } = setup(() => of({ ...reading, segments: [{ id: 's1', source: '甲', translated: '  ', issues: [{ severity: 'BLOCKER', note: 'thiếu' }] }] }));
    expect(host.querySelector('.nt-flagged')?.textContent).toContain('(câu này bị để trống)');
  });

  it('lists issues that point at no segment', () => {
    const { text } = setup(() => of({ ...reading, otherIssues: [{ severity: 'MAJOR', note: 'thiếu một câu' }] }));
    expect(text()).toContain('MAJOR: thiếu một câu');
  });

  it('loads again when the chapter in the address changes', () => {
    const { fixture, api, params } = setup();
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    fixture.componentInstance['open']('c2');
    expect(navigate).toHaveBeenCalledWith(['/novel-translate/novels/n1/chapters/c2']);
    params.next(convertToParamMap({ novelId: 'n1', chapterId: 'c2' }));
    expect(api.get).toHaveBeenLastCalledWith('n1', 'c2');
  });
});
