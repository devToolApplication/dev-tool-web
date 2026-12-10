import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, convertToParamMap, provideRouter } from '@angular/router';
import { NEVER, of } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { PermissionService } from '@core/auth/permission.service';
import { TRADE_BOT_REALTIME } from '../../../../core/integrations/stomp/realtime-client';
import { ExperimentsApiService } from '../../api/experiments-api.service';
import { toExperiment } from '../../models/experiment/experiment.mapper';
import { AiJobsStore } from '../../stores/ai-jobs.store';
import { FakeRealtime } from '../../testing/fake-realtime';
import { TradeBotModule } from '../../trade-bot.module';
import { ExperimentsListPage } from './experiments-list.page';

function setup(write: boolean) {
  TestBed.resetTestingModule();
  const rows = [toExperiment({ id: 'e1', title: 'Phiên một', intent: 'Ý tưởng một', status: 'OPEN', budget: { maxRuns: 50, used: 25, maxConcurrent: 4 }, runsSummary: { pass: 3, running: 1, total: 10 }, createdAt: '2026-01-01T00:00:00Z' })];
  const api = { searchExperiments: vi.fn().mockReturnValue(of({ items: rows, page: 0, size: 10, totalElements: 1, totalPages: 1, counts: null })) };
  TestBed.configureTestingModule({
    imports: [TradeBotModule],
    providers: [
      provideRouter([]),
      { provide: PermissionService, useValue: { has: () => write } },
      { provide: TRADE_BOT_REALTIME, useValue: new FakeRealtime() },
      { provide: ExperimentsApiService, useValue: api },
      { provide: AiJobsStore, useValue: { jobFor: () => () => null, isStarting: () => () => false, finished$: NEVER, startJob: vi.fn() } },
      { provide: ActivatedRoute, useValue: { queryParamMap: of(convertToParamMap({})), snapshot: { queryParamMap: convertToParamMap({}) } } },
    ],
  });
  const nav = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
  const f = TestBed.createComponent(ExperimentsListPage);
  f.detectChanges();
  return { f, nav, el: f.nativeElement as HTMLElement };
}

describe('ExperimentsListPage', () => {
  it('hiện tiêu đề, ĐẠT / tổng và thanh ngân sách', () => {
    const { el } = setup(true);
    expect(el.textContent).toContain('Phiên một');
    expect(el.textContent).toContain('3 / 10');
    expect(el.querySelector('app-progress-meter')).not.toBeNull();
  });

  it('chỉ người có quyền ghi thấy nút Tạo phiên từ ý tưởng', () => {
    expect(setup(true).el.querySelector('tb-explore-idea-dialog')).not.toBeNull();
    expect(setup(false).el.querySelector('tb-explore-idea-dialog')).toBeNull();
  });

  it('mở một phiên điều hướng tới experiments/:id', () => {
    const { f, nav } = setup(true);
    (f.componentInstance as unknown as { open(e: { id: string }): void }).open({ id: 'e1' });
    expect(nav).toHaveBeenCalledWith('/trade-bot/experiments/e1');
  });
});
