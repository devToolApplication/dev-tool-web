import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { NEVER, of } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { PermissionService } from '@core/auth/permission.service';
import { TRADE_BOT_REALTIME } from '../../../../core/integrations/stomp/realtime-client';
import { ExperimentsApiService } from '../../api/experiments-api.service';
import { toExperimentDetail, toLeaderboardRow } from '../../models/experiment/experiment.mapper';
import { AiJobsStore } from '../../stores/ai-jobs.store';
import { FakeRealtime } from '../../testing/fake-realtime';
import { TradeBotModule } from '../../trade-bot.module';
import { ExperimentDetailPage } from './experiment-detail.page';

function setup(over: Record<string, unknown> = {}) {
  TestBed.resetTestingModule();
  const detail = toExperimentDetail({ id: 'e1', title: 'Ý tưởng A', intent: 'Bán tại kháng cự', status: 'OPEN', budget: { maxRuns: 50, used: 10, maxConcurrent: 4 }, runsSummary: { pass: 1, running: 2, total: 10 }, notes: [{ at: '2026-01-01T00:00:00Z', text: 'Ghi chú một' }], draftSetups: [{ code: 'S1', version: 2 }], ...over });
  const board = [toLeaderboardRow({ runId: 'r1', setup: { code: 'S1', version: 2 }, pass: true, calmar: 1.9 }), toLeaderboardRow({ runId: 'r2', setup: { code: 'S1', version: 1 }, pass: false, failedChecks: ['maxDrawdownPct'], calmar: 1.2 })];
  const api = { getExperiment: vi.fn().mockReturnValue(of(detail)), getLeaderboard: vi.fn().mockReturnValue(of(board)) };
  TestBed.configureTestingModule({
    imports: [TradeBotModule],
    providers: [
      provideRouter([]),
      { provide: PermissionService, useValue: { has: () => true } },
      { provide: TRADE_BOT_REALTIME, useValue: new FakeRealtime() },
      { provide: ExperimentsApiService, useValue: api },
      { provide: AiJobsStore, useValue: { jobById: () => () => null, trackJob: vi.fn(), stopJob: vi.fn(), jobFor: () => () => null, isStarting: () => () => false, finished$: NEVER } },
      { provide: ActivatedRoute, useValue: { paramMap: of(convertToParamMap({ id: 'e1' })), snapshot: { paramMap: convertToParamMap({ id: 'e1' }) } } },
    ],
  });
  const f = TestBed.createComponent(ExperimentDetailPage);
  f.detectChanges();
  f.detectChanges();
  return { f, api, el: f.nativeElement as HTMLElement };
}

describe('ExperimentDetailPage', () => {
  it('hiện ý tưởng, thẻ ngân sách, bảng xếp hạng, ghi chú và setup nháp', () => {
    const { el } = setup();
    expect(el.textContent).toContain('Bán tại kháng cự');
    expect(el.querySelector('tb-experiment-budget')?.textContent).toContain('10 / 50');
    expect(el.querySelector('tb-experiment-leaderboard')).not.toBeNull();
    expect(el.querySelector('tb-experiment-notes')?.textContent).toContain('Ghi chú một');
    expect(el.querySelector('tb-experiment-drafts a')?.getAttribute('href')).toContain('/setups/S1');
  });

  it('notes thiếu (API chưa trả) → ẩn cả khối ghi chú', () => {
    const { el } = setup({ notes: null });
    expect(el.querySelector('tb-experiment-notes')).toBeNull();
    expect(el.querySelector('tb-experiment-leaderboard')).not.toBeNull();
  });

  it('lần chạy ĐẠT là dòng nổi bật, lần chạy trượt có chip check trượt', () => {
    const { el } = setup();
    expect(el.querySelectorAll('tb-experiment-leaderboard .is-highlight').length).toBeGreaterThanOrEqual(1);
    expect(el.querySelector('tb-experiment-leaderboard app-chip')).not.toBeNull();
  });
});
