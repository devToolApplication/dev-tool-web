import {
  ChangeDetectionStrategy,
  Component,
  OnDestroy,
  effect,
  inject,
  input,
  model,
  output,
  signal,
} from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { I18nService } from '../../../../../core/i18n/i18n.service';
import { ToastService } from '../../../../../core/notifications/toast.service';
import type { SelectOption } from '@shared/ui/primitives/select/select';
import { CandleDataApiService, extractCandleApiError } from '../../api/candle-data-api.service';
import { datetimeLocalToUtcIso } from '../../models/candle-date-time';
import type {
  CreateBackfillJobRequestDto,
  CreateIncrementalJobRequestDto,
  DatasetItemDto,
  DatasetJobDetailDto,
  IngestionMode,
  MarketType,
} from '../../models/candle-data.model';

// ponytail: single-job dialog with polling; upgrade to background task manager when multiple concurrent sync jobs run
@Component({
  selector: 'app-dataset-job-dialog',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './dataset-job-dialog.component.html',
  styleUrl: './dataset-job-dialog.component.css',
})
export class DatasetJobDialogComponent implements OnDestroy {
  private readonly fb = inject(FormBuilder);
  private readonly api = inject(CandleDataApiService);
  private readonly toast = inject(ToastService);
  private readonly i18n = inject(I18nService);

  readonly visible = model<boolean>(false);
  readonly initialMode = input<IngestionMode>('BACKFILL');
  readonly baseDataset = input<DatasetItemDto | null>(null);

  readonly jobCompleted = output<string>();

  readonly submitting = signal(false);
  readonly polling = signal(false);
  readonly activeJob = signal<DatasetJobDetailDto | null>(null);
  readonly errorMessage = signal<string | null>(null);

  readonly marketTypes: SelectOption[] = [
    { label: 'quantBacktest.candles.marketType.spot', value: 'SPOT' },
    { label: 'quantBacktest.candles.marketType.usdMFutures', value: 'USD_M_FUTURES' },
    { label: 'quantBacktest.candles.marketType.coinMFutures', value: 'COIN_M_FUTURES' },
    { label: 'quantBacktest.candles.marketType.perpetualFutures', value: 'PERPETUAL_FUTURES' },
  ];

  readonly form: FormGroup = this.fb.group({
    mode: ['BACKFILL', Validators.required],
    provider: ['BINANCE', Validators.required],
    marketType: ['USD_M_FUTURES', Validators.required],
    instrumentId: ['BTCUSDT-PERP', Validators.required],
    start: ['', Validators.required],
    end: ['', Validators.required],
    baseDatasetVersion: [''],
  });

  private pollTimer: ReturnType<typeof setInterval> | null = null;

  constructor() {
    effect(() => {
      if (this.visible()) {
        this.resetDialog();
      }
    });
  }

  ngOnDestroy(): void {
    this.stopPolling();
  }

  get isIncremental(): boolean {
    return this.form.get('mode')?.value === 'INCREMENTAL';
  }

  onModeChange(mode: IngestionMode): void {
    this.form.patchValue({ mode });
    if (mode === 'INCREMENTAL') {
      this.form.get('start')?.clearValidators();
      this.form.get('baseDatasetVersion')?.setValidators(Validators.required);
      const base = this.baseDataset();
      if (base) {
        this.form.patchValue({
          baseDatasetVersion: base.datasetVersion,
          provider: base.provider,
          marketType: base.marketType,
          instrumentId: base.instrumentIds[0] ?? '',
        });
      }
    } else {
      this.form.get('start')?.setValidators(Validators.required);
      this.form.get('baseDatasetVersion')?.clearValidators();
    }
    this.form.get('start')?.updateValueAndValidity();
    this.form.get('baseDatasetVersion')?.updateValueAndValidity();
  }

  onSubmit(): void {
    if (this.form.invalid || this.submitting() || this.polling()) {
      return;
    }

    this.submitting.set(true);
    this.errorMessage.set(null);

    const val = this.form.value;
    const idempotencyKey = crypto.randomUUID();

    if (val.mode === 'INCREMENTAL') {
      const payload: CreateIncrementalJobRequestDto = {
        mode: 'INCREMENTAL',
        baseDatasetVersion: val.baseDatasetVersion,
        provider: val.provider,
        marketType: val.marketType,
        instrumentIds: [String(val.instrumentId || '').trim()],
        end: datetimeLocalToUtcIso(val.end),
      };

      this.api.createDatasetJob(payload, idempotencyKey).subscribe({
        next: (res) => {
          this.submitting.set(false);
          this.toast.info('quantBacktest.candles.job.started');
          this.startPolling(res.jobRunId);
        },
        error: (err: unknown) => {
          this.submitting.set(false);
          const parsed = extractCandleApiError(err);
          this.errorMessage.set(parsed.message);
          this.toast.error('quantBacktest.candles.job.failed', parsed.message);
        },
      });
    } else {
      const payload: CreateBackfillJobRequestDto = {
        mode: 'BACKFILL',
        provider: val.provider,
        marketType: val.marketType,
        instrumentIds: [String(val.instrumentId || '').trim()],
        start: datetimeLocalToUtcIso(val.start),
        end: datetimeLocalToUtcIso(val.end),
      };

      this.api.createDatasetJob(payload, idempotencyKey).subscribe({
        next: (res) => {
          this.submitting.set(false);
          this.toast.info('quantBacktest.candles.job.started');
          this.startPolling(res.jobRunId);
        },
        error: (err: unknown) => {
          this.submitting.set(false);
          const parsed = extractCandleApiError(err);
          this.errorMessage.set(parsed.message);
          this.toast.error('quantBacktest.candles.job.failed', parsed.message);
        },
      });
    }
  }

  private startPolling(jobRunId: string): void {
    this.polling.set(true);
    this.stopPolling();

    this.pollTimer = setInterval(() => {
      this.api.getDatasetJob(jobRunId).subscribe({
        next: (detail) => {
          this.activeJob.set(detail);
          if (detail.status === 'COMPLETED') {
            this.stopPolling();
            this.toast.success('quantBacktest.candles.job.completed');
            this.jobCompleted.emit(jobRunId);
            this.close();
          } else if (detail.status === 'FAILED') {
            this.stopPolling();
            const msg =
              detail.downstreamError?.message ||
              this.i18n.t('quantBacktest.candles.job.executionFailed');
            this.errorMessage.set(msg);
            this.toast.error('quantBacktest.candles.job.failed', msg);
          }
        },
        error: (err: unknown) => {
          this.stopPolling();
          const parsed = extractCandleApiError(err);
          this.errorMessage.set(parsed.message);
        },
      });
    }, 2000);
  }

  private stopPolling(): void {
    if (this.pollTimer) {
      clearInterval(this.pollTimer);
      this.pollTimer = null;
    }
    this.polling.set(false);
  }

  getJobStatusI18nKey(status?: string | null): string {
    if (!status || status === 'STARTED') return 'quantBacktest.candles.jobStatus.started';
    if (status === 'RUNNING') return 'quantBacktest.candles.jobStatus.running';
    if (status === 'COMPLETED' || status === 'SUCCEEDED')
      return 'quantBacktest.candles.jobStatus.completed';
    if (status === 'FAILED') return 'quantBacktest.candles.jobStatus.failed';
    return status;
  }

  close(): void {
    if (this.polling()) {
      this.stopPolling();
    }
    this.visible.set(false);
  }

  private resetDialog(): void {
    this.submitting.set(false);
    this.polling.set(false);
    this.activeJob.set(null);
    this.errorMessage.set(null);
    this.stopPolling();

    const mode = this.initialMode();
    const now = new Date();
    const endIso = now.toISOString().slice(0, 16);
    const startIso = new Date(now.getTime() - 30 * 24 * 3600 * 1000).toISOString().slice(0, 16);
    const base = this.baseDataset();

    if (mode === 'INCREMENTAL' && base) {
      this.form.reset({
        mode: 'INCREMENTAL',
        baseDatasetVersion: base.datasetVersion,
        provider: base.provider,
        marketType: base.marketType,
        instrumentId: base.instrumentIds[0] ?? '',
        start: '',
        end: endIso,
      });
    } else {
      this.form.reset({
        mode: 'BACKFILL',
        baseDatasetVersion: '',
        provider: 'BINANCE',
        marketType: 'USD_M_FUTURES',
        instrumentId: 'BTCUSDT-PERP',
        start: startIso,
        end: endIso,
      });
    }
    this.onModeChange(mode);
  }
}
