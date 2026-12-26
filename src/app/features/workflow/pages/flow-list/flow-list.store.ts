import { DestroyRef, Injectable, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { extractErrorMessage } from '@core/http/error-message';
import { WorkflowApi } from '../../api/workflow-api';
import type { FlowSummaryDto } from '../../models/workflow.dto';

@Injectable()
export class FlowListStore {
  private readonly api = inject(WorkflowApi);
  private readonly destroyRef = inject(DestroyRef);
  private readonly _rows = signal<readonly FlowSummaryDto[]>([]);
  private readonly _loading = signal(false);
  private readonly _error = signal<string | null>(null);

  readonly rows = this._rows.asReadonly();
  readonly loading = this._loading.asReadonly();
  readonly error = this._error.asReadonly();
  readonly isDemo = this.api.isDemo;

  load(): void {
    this._loading.set(true);
    this._error.set(null);
    this.api.listFlows().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (flows) => {
        this._rows.set(flows);
        this._loading.set(false);
      },
      error: (error: unknown) => {
        this._error.set(extractErrorMessage(error) ?? 'workflow.flows.loadFailed');
        this._loading.set(false);
      },
    });
  }
}
