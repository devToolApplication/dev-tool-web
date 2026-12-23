import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { BehaviorSubject, NEVER, of } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { PermissionService } from '@core/auth/permission.service';
import { TRADE_BOT_REALTIME } from '../../../../core/integrations/stomp/realtime-client';
import { ReviewsApiService } from '../../api/reviews-api.service';
import { RunsApiService } from '../../api/runs-api.service';
import { SetupsApiService } from '../../api/setups-api.service';
import { toRun } from '../../models/run/run.mapper';
import { FakeRealtime } from '../../testing/fake-realtime';
import { TradeBotModule } from '../../trade-bot.module';
import { RunComparePage } from './run-compare.page';

const mkRun = (id: string, cagr: number) =>
  toRun({ runId: id, setupCode: 'S', version: 1, mode: 'WALK_FORWARD', status: 'DONE', pass: true, summary: { cagrPct: cagr, maxDrawdownPct: 10, profitableInstrumentsPct: 70, totalTrades: 300, expectancyR: 0.2, paramStability: 0.6 }, checks: [], metrics: null, instrumentStats: [] } as never);

function setup(query: Record<string, string>, comparison: { markdown: string } | null = null) {
  TestBed.resetTestingModule();
  const q$ = new BehaviorSubject(convertToParamMap(query));
  const runs = { getRun: vi.fn((id: string) => of(mkRun(id, id === 'a' ? 18 : 15))), getComparison: vi.fn().mockReturnValue(of(comparison)) };
  TestBed.configureTestingModule({
    imports: [TradeBotModule],
    providers: [
      provideRouter([]),
      { provide: PermissionService, useValue: { has: () => true } },
      { provide: TRADE_BOT_REALTIME, useValue: new FakeRealtime() },
      { provide: RunsApiService, useValue: runs },
      { provide: SetupsApiService, useValue: { getVersion: (_: string, v: number) => of({ spec: { lookback: v === 1 ? 20 : 30 } }) } },
      { provide: ReviewsApiService, useValue: { listReviews: () => of([]) } },
      { provide: ActivatedRoute, useValue: { queryParamMap: q$.asObservable(), snapshot: { queryParamMap: q$.value }, paramMap: NEVER } },
    ],
  });
  const f = TestBed.createComponent(RunComparePage);
  f.detectChanges();
  return { f, runs, el: f.nativeElement as HTMLElement };
}

describe('RunComparePage', () => {
  it('thiếu a hoặc b → app-error-state có tiêu đề missingRun, không gọi API', () => {
    const { el, runs } = setup({ a: 'a' });
    expect(el.querySelector('app-error-state')?.getAttribute('title')).toBe('tradeBot.compare.missingRun');
    expect(runs.getRun).not.toHaveBeenCalled();
  });

  it('đủ a và b → hai cột; cột B có chênh so với A; có bảng tham số', () => {
    const { el, f } = setup({ a: 'a', b: 'b' });
    expect(el.querySelectorAll('tb-compare-run-column')).toHaveLength(2);
    expect(el.querySelector('app-alert')?.textContent).toContain('v1 · a');
    (el.querySelector('[data-action="all"] button') as HTMLButtonElement).click();
    f.detectChanges();
    expect(el.querySelector('tb-compare-run-column:nth-of-type(2) tb-metric-delta')?.textContent).toContain('3');
    expect(el.querySelector('tb-compare-param-diff')?.textContent).toContain('lookback');
  });

  it('có nhận xét AI thì hiện khối "Nhận xét so sánh của AI"; chưa có thì hiện gợi ý', () => {
    const withNote = setup({ a: 'a', b: 'b' }, { markdown: '**B** tốt hơn' });
    expect(withNote.el.querySelector('tb-compare-ai .ai')?.textContent).toContain('Nhận xét so sánh của AI');
    const without = setup({ a: 'a', b: 'b' }, null);
    expect(without.el.querySelector('tb-compare-ai .ai')).toBeNull();
    expect(without.el.querySelector('tb-compare-ai .hint')).not.toBeNull();
  });
});
