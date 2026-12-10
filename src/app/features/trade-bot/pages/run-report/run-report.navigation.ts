import { Injectable, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { map } from 'rxjs';
import type { Run } from '../../models/run/run.model';
import { TRADE_BOT_ROUTES } from '../../trade-bot.constants';
import type { EvidenceTarget } from '../../utils/evidence-navigation';

/** Đọc route và điều hướng của màn Báo cáo run; cung cấp ở page để chết theo màn. */
@Injectable()
export class RunReportNavigation {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  readonly runId = toSignal(this.route.paramMap.pipe(map((p) => p.get('runId') ?? '')), { initialValue: '' });
  readonly query = toSignal(this.route.queryParamMap, { initialValue: this.route.snapshot?.queryParamMap });

  /** Bộ đọc query cho tab Lệnh (chỉ đọc lúc khởi tạo tab). */
  readonly queryGetter = (k: string): string | null => this.query()?.get(k) ?? null;

  setTab(value: string): void {
    void this.router.navigate([], { relativeTo: this.route, queryParams: { tab: value }, replaceUrl: false });
  }

  openTrades(query: Record<string, string>): void {
    void this.router.navigate([], { relativeTo: this.route, queryParams: { tab: 'trades', ...query } });
  }

  writeTradesQuery(q: Record<string, string | null>): void {
    void this.router.navigate([], { relativeTo: this.route, queryParams: q, queryParamsHandling: 'merge', replaceUrl: true });
  }

  writeItem(itemId: string | null): void {
    void this.router.navigate([], { relativeTo: this.route, queryParams: { item: itemId }, queryParamsHandling: 'merge', replaceUrl: true });
  }

  toEvidence(target: EvidenceTarget): void {
    if (target.kind === 'link') {
      void this.router.navigate([target.link.path], { queryParams: target.link.queryParams ?? undefined });
    } else {
      this.openTrades({ trade: `${target.instrumentId}:${target.tradeNo}` });
    }
  }

  toApprove(run: Run): void {
    void this.router.navigate([TRADE_BOT_ROUTES.setup(run.setupCode)], { queryParams: { tab: 'overview', approveRun: run.runId } });
  }

  toChart(run: Run, instrumentId?: string): void {
    const id = instrumentId ?? run.instrumentStats[0]?.instrumentId ?? 'BTCUSDT';
    const l = TRADE_BOT_ROUTES.chart({ instrumentId: id, runId: run.runId });
    void this.router.navigate([l.path], { queryParams: l.queryParams ?? undefined });
  }

  toCompare(otherRunId: string): void {
    const l = TRADE_BOT_ROUTES.compare(this.runId(), otherRunId);
    void this.router.navigate([l.path], { queryParams: l.queryParams ?? undefined });
  }
}
