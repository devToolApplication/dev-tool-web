import { toInstrumentId } from '../models/rule/preview.mapper';
import { DestroyRef, Injectable, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { extractErrorMessage } from '@core/http/error-message';
import { RulesApiService } from '../api/rules-api.service';
import { InstrumentsApiService } from '../api/instruments-api.service';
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
  private readonly instruments = inject(InstrumentsApiService);
  private seq = 0;

  private readonly _result = signal<PreviewResult | null>(null);
  readonly result = this._result.asReadonly();
  private readonly _candles = signal<readonly CandleDto[]>([]);
  readonly candles = this._candles.asReadonly();
  private readonly _isRunning = signal(false);
  readonly isRunning = this._isRunning.asReadonly();
  private readonly _isStale = signal(false);
  readonly isStale = this._isStale.asReadonly();
  private readonly _error = signal<string | null>(null);
  readonly error = this._error.asReadonly();
  private readonly _syntaxError = signal<JsonSyntaxError | null>(null);
  readonly syntaxError = this._syntaxError.asReadonly();
  /** Alias của nhánh đang bật lớp phủ; mặc định bật hết sau mỗi lần có kết quả. */
  private readonly _coins = signal<readonly string[]>([]);
  /** Danh sách mã coin cho ô chọn. */
  readonly coins = this._coins.asReadonly();
  private readonly _visible = signal<ReadonlySet<string>>(new Set());
  readonly visible = this._visible.asReadonly();

  /** Xem trước từ văn bản JSON đang sửa. Lỗi cú pháp: không gửi, đánh dấu cũ, báo đúng dòng. */
  runFromText(text: string, p: PreviewParams): void {
    const syntax = checkJsonSyntax(text);
    this._syntaxError.set(syntax);
    if (syntax) {
      this._isStale.set(this.result() !== null);
      this._error.set(null);
      return;
    }
    this.run({ ...p, spec: JSON.parse(text) } as PreviewParams & { spec: unknown });
  }

  run(p: PreviewParams & { spec?: unknown }): void {
    this._syntaxError.set(null);
    const bars = (p.to - p.from) / CHART_TF_MS[p.tf];
    if (!(bars >= 0) || bars > CHART_MAX_BARS) {
      this._error.set('tradeBot.preview.rangeTooLarge');
      return;
    }
    const req: PreviewRequest = { spec: p.spec, ref: p.ref ?? null, instrumentId: p.instrumentId, tf: p.tf, from: p.from, to: p.to };
    const seq = ++this.seq;
    this._isRunning.set(true);
    this._error.set(null);
    (p.target === 'setup' ? this.api.previewSetup(req) : this.api.previewRule(req)).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (r) => {
        if (seq !== this.seq) return;
        this._result.set(r);
        this._visible.set(new Set(r.branches.map((b) => b.alias)));
        this._isStale.set(false);
        this._isRunning.set(false);
        this.charts.getCandles({ instrumentId: toInstrumentId(p.instrumentId), tf: p.tf, from: p.from, to: p.to }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: (c) => seq === this.seq && this._candles.set(c), error: () => seq === this.seq && this._candles.set([]) });
      },
      error: (e: unknown) => {
        if (seq !== this.seq) return;
        this._isStale.set(this.result() !== null);
        this._error.set(extractErrorMessage(e) ?? 'tradeBot.preview.failed');
        this._isRunning.set(false);
      },
    });
  }

  toggle(alias: string): void {
    const next = new Set(this.visible());
    if (next.has(alias)) next.delete(alias);
    else next.add(alias);
    this._visible.set(next);
  }

  loadCoins(): void {
    this.instruments.searchInstruments({ size: 100 }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: (p) => this._coins.set(p.items.map((i) => i.symbol)) });
  }

  /** Đánh dấu kết quả đã cũ khi người dùng sửa spec sau lần chạy gần nhất. */
  markStale(): void {
    if (this.result()) this._isStale.set(true);
  }
}
