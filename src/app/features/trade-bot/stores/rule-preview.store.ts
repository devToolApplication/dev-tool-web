import { DestroyRef, Injectable, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { extractErrorMessage } from '@core/http/error-message';
import { RulesApiService } from '../api/rules-api.service';
import { TradeChartsApiService } from '../api/trade-charts-api.service';
import type { CandleDto } from '../api/trade-charts-api.service';
import { CHART_MAX_BARS, CHART_TF_MS } from '../models/chart/chart.model';
import type { ChartTf } from '../models/chart/chart.model';
import type { PreviewRequest, PreviewResult } from '../models/rule/rule.model';
import { checkJsonSyntax } from '../pages/setup-detail/json-config-editor/json-config-editor.component';
import type { JsonSyntaxError } from '../pages/setup-detail/json-config-editor/json-config-editor.component';

export interface PreviewParams {
  readonly ref?: string | null;
  readonly instrumentId: string;
  readonly tf: ChartTf;
  readonly from: number;
  readonly to: number;
  /** `setup` xem trước cả setup nháp; mặc định xem trước một rule. */
  readonly target?: 'rule' | 'setup';
}

/** Xem trước rule trên chart (API-012). Spec lỗi hoặc khoảng quá rộng thì không gửi, giữ kết quả cũ. */
@Injectable()
export class RulePreviewStore {
  private readonly api = inject(RulesApiService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly charts = inject(TradeChartsApiService);
  private seq = 0;

  readonly result = signal<PreviewResult | null>(null);
  readonly candles = signal<readonly CandleDto[]>([]);
  readonly isRunning = signal(false);
  readonly isStale = signal(false);
  readonly error = signal<string | null>(null);
  readonly syntaxError = signal<JsonSyntaxError | null>(null);
  /** Alias của nhánh đang bật lớp phủ; mặc định bật hết sau mỗi lần có kết quả. */
  readonly visible = signal<ReadonlySet<string>>(new Set());

  /** Xem trước từ văn bản JSON đang sửa. Lỗi cú pháp: không gửi, đánh dấu cũ, báo đúng dòng. */
  runFromText(text: string, p: PreviewParams): void {
    const syntax = checkJsonSyntax(text);
    this.syntaxError.set(syntax);
    if (syntax) {
      this.isStale.set(this.result() !== null);
      this.error.set(null);
      return;
    }
    this.run({ ...p, spec: JSON.parse(text) } as PreviewParams & { spec: unknown });
  }

  run(p: PreviewParams & { spec?: unknown }): void {
    this.syntaxError.set(null);
    const bars = (p.to - p.from) / CHART_TF_MS[p.tf];
    if (!(bars >= 0) || bars > CHART_MAX_BARS) {
      this.error.set('tradeBot.preview.rangeTooLarge');
      return;
    }
    const req: PreviewRequest = { spec: p.spec, ref: p.ref ?? null, instrumentId: p.instrumentId, tf: p.tf, from: p.from, to: p.to };
    const seq = ++this.seq;
    this.isRunning.set(true);
    this.error.set(null);
    (p.target === 'setup' ? this.api.previewSetup(req) : this.api.previewRule(req)).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (r) => {
        if (seq !== this.seq) return;
        this.result.set(r);
        this.visible.set(new Set(r.branches.map((b) => b.alias)));
        this.isStale.set(false);
        this.isRunning.set(false);
        this.charts.getCandles({ instrumentId: p.instrumentId, tf: p.tf, from: p.from, to: p.to }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: (c) => seq === this.seq && this.candles.set(c), error: () => seq === this.seq && this.candles.set([]) });
      },
      error: (e: unknown) => {
        if (seq !== this.seq) return;
        this.isStale.set(this.result() !== null);
        this.error.set(extractErrorMessage(e) ?? 'tradeBot.preview.failed');
        this.isRunning.set(false);
      },
    });
  }

  toggle(alias: string): void {
    const next = new Set(this.visible());
    if (next.has(alias)) next.delete(alias);
    else next.add(alias);
    this.visible.set(next);
  }

  /** Đánh dấu kết quả đã cũ khi người dùng sửa spec sau lần chạy gần nhất. */
  markStale(): void {
    if (this.result()) this.isStale.set(true);
  }
}
