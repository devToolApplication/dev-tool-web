import {
  ChangeDetectionStrategy,
  Component,
  effect,
  inject,
  input,
  model,
  output,
  signal,
} from '@angular/core';
import { ToastService } from '../../../../../core/notifications/toast.service';
import { CandleDataApiService, extractCandleApiError } from '../../api/candle-data-api.service';
import type { DatasetItemDto } from '../../models/candle-data.model';

// ponytail: exact-string confirmation dialog; upgrade to soft-archive workflow when soft-delete policy is defined
@Component({
  selector: 'app-dataset-delete-dialog',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './dataset-delete-dialog.component.html',
  styleUrl: './dataset-delete-dialog.component.css',
})
export class DatasetDeleteDialogComponent {
  private readonly api = inject(CandleDataApiService);
  private readonly toast = inject(ToastService);

  readonly visible = model<boolean>(false);
  readonly dataset = input<DatasetItemDto | null>(null);

  readonly deleted = output<string>();

  readonly confirmationInput = signal('');
  readonly deleting = signal(false);
  readonly errorMessage = signal<string | null>(null);
  readonly errorCode = signal<string | null>(null);

  constructor() {
    effect(() => {
      if (this.visible()) {
        this.confirmationInput.set('');
        this.deleting.set(false);
        this.errorMessage.set(null);
        this.errorCode.set(null);
      }
    });
  }

  get isConfirmed(): boolean {
    const ds = this.dataset();
    if (!ds) return false;
    return this.confirmationInput().trim() === ds.datasetVersion.trim();
  }

  onInputChange(val: string): void {
    this.confirmationInput.set(val);
  }

  onDelete(): void {
    const ds = this.dataset();
    if (!ds || !this.isConfirmed || this.deleting()) {
      return;
    }

    const version = ds.datasetVersion;
    this.deleting.set(true);
    this.errorMessage.set(null);
    this.errorCode.set(null);

    this.api.deleteDataset(version).subscribe({
      next: () => {
        this.deleting.set(false);
        this.toast.success('quantBacktest.candles.delete.success');
        this.deleted.emit(version);
        this.close();
      },
      error: (err: unknown) => {
        this.deleting.set(false);
        const parsed = extractCandleApiError(err);
        this.errorMessage.set(parsed.message);
        this.errorCode.set(parsed.code);
        this.toast.error('quantBacktest.candles.delete.failed', parsed.message);
      },
    });
  }

  close(): void {
    this.visible.set(false);
  }
}
