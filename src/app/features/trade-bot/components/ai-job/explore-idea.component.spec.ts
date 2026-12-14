import { TestBed } from '@angular/core/testing';
import { Subject } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { PermissionService } from '@core/auth/permission.service';
import { of, throwError } from 'rxjs';
import { InstrumentsApiService } from '../../api/instruments-api.service';
import { TRADE_BOT_REALTIME } from '../../../../core/integrations/stomp/realtime-client';
import { targetKey } from '../../models/ai-job/ai-job-target';
import type { AiJob } from '../../models/ai-job/ai-job.model';
import { AiJobsStore } from '../../stores/ai-jobs.store';
import { FakeRealtime } from '../../testing/fake-realtime';
import { TradeBotModule } from '../../trade-bot.module';
import { ExploreIdeaComponent } from './explore-idea.component';

function setup(listSymbols: () => unknown = () => of(['BTCUSDT', 'ETHUSDT'])) {
  TestBed.resetTestingModule();
  const instruments = { listSymbols: vi.fn(listSymbols) };
  const finished$ = new Subject<AiJob>();
  const jobs = { startJob: vi.fn(), jobFor: () => () => null, isStarting: () => () => false, finished$: finished$.asObservable() };
  TestBed.configureTestingModule({
    imports: [TradeBotModule],
    providers: [{ provide: PermissionService, useValue: { has: () => true } }, { provide: TRADE_BOT_REALTIME, useValue: new FakeRealtime() }, { provide: AiJobsStore, useValue: jobs }, { provide: InstrumentsApiService, useValue: instruments }],
  });
  const f = TestBed.createComponent(ExploreIdeaComponent);
  f.componentRef.setInput('visible', true);
  f.detectChanges();
  return { f, c: f.componentInstance as unknown as { onSubmitted(r: unknown): void; symbols(): string[]; symbolsError(): string | null }, jobs, finished$, instruments };
}
const req = { idea: 'Ý tưởng để chạy thử', budget: 50, universe: [], timeframes: [] };
const job = (targetKey: string): AiJob => ({ id: 'j', type: 'EXPLORE_IDEA', target: {}, targetKey, note: null, status: 'SUCCEEDED', limits: { apiCalls: 0, backtests: 0 }, usage: { apiCalls: 0, backtests: 0 }, lastStep: null, resultLinks: [{ kind: 'EXPERIMENT', ref: 'exp_9' }], errorCode: null, errorMessage: null, createdBy: null, createdAt: '', startedAt: null, finishedAt: null });

describe('ExploreIdeaComponent', () => {
  it('nhận yêu cầu từ hộp thoại → bắt đầu job EXPLORE_IDEA', () => {
    const { c, jobs } = setup();
    c.onSubmitted(req);
    expect(jobs.startJob).toHaveBeenCalledWith('EXPLORE_IDEA', req);
  });

  it('job của chính yêu cầu này xong → created phát mã; job khác bị bỏ qua', () => {
    const { f, c, finished$ } = setup();
    const created = vi.fn();
    f.componentInstance.created.subscribe(created);
    c.onSubmitted(req);
    finished$.next(job('OTHER'));
    expect(created).not.toHaveBeenCalled();
    finished$.next(job(targetKey('EXPLORE_IDEA', req)));
    expect(created).toHaveBeenCalledWith('exp_9');
  });

  it('nạp danh sách coin một lần khi hộp thoại mở và truyền xuống làm lựa chọn', () => {
    const { c, instruments } = setup();
    expect(instruments.listSymbols).toHaveBeenCalledTimes(1);
    expect(c.symbols()).toEqual(['BTCUSDT', 'ETHUSDT']);
  });

  it('chưa mở thì chưa nạp; không có coin nào thì danh sách rỗng, không báo lỗi', () => {
    const { f, instruments } = setup(() => of([]));
    expect(instruments.listSymbols).toHaveBeenCalledTimes(1);
    f.componentRef.setInput('visible', false);
    f.detectChanges();
    expect(instruments.listSymbols).toHaveBeenCalledTimes(1);
    expect((f.componentInstance as unknown as { symbolsError(): string | null }).symbolsError()).toBeNull();
  });

  it('API lỗi → báo lỗi, không giả danh sách coin', () => {
    const { c } = setup(() => throwError(() => new Error('boom')));
    expect(c.symbols()).toEqual([]);
    expect(c.symbolsError()).toBe('tradeBot.exploreIdea.symbolsLoadFailed');
  });
});
