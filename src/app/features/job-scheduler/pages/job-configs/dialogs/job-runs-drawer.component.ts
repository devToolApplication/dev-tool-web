import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
} from '@angular/core';
import { formatDate } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { extractErrorMessage } from '@core/http/error-message';
import { JobConfigsApiService } from '../../../api/job-configs-api.service';
import type { JobRunRow, JobRunStatus } from '../../../models/job-config.model';
import type { TablePage } from '@shared/ui/patterns/table/table-config.model';
import type { TableConfig } from '@shared/ui/patterns/table/table-config.model';
import type { SelectValue } from '@shared/ui/primitives/select/select';
import { isCurrentJobRunsResponse, queryForStatusChange } from './job-runs-drawer.vm';

const formatStartedAt = (value: string): string =>
  value ? formatDate(value, 'dd/MM/yyyy HH:mm:ss', 'en-US') : '—';

@Component({
  selector: 'js-job-runs-drawer',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './job-runs-drawer.component.html',
  styleUrl: './job-runs-drawer.component.css',
})
export class JobRunsDrawerComponent {
  private readonly api = inject(JobConfigsApiService);
  private readonly destroyRef = inject(DestroyRef);
  private sequence = 0;
  private previousCode: string | null = null;
  readonly code = input<string | null>(null);
  readonly closed = output<void>();
  protected readonly rows = signal<readonly JobRunRow[]>([]);
  protected readonly page = signal<TablePage>({ page: 0, size: 10, totalElements: 0 });
  protected readonly loading = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly status = signal<JobRunStatus | null>(null);
  protected readonly tableConfig: TableConfig<JobRunRow> = {
    rowKey: (row) => row.id,
    mobileLayout: 'cards',
    columns: [
      {
        key: 'startedAt',
        header: 'jobScheduler.jobs.history.when',
        type: 'text',
        value: (row) => formatStartedAt(row.startedAt),
        mobilePriority: 1,
      },
      {
        key: 'triggerType',
        header: 'jobScheduler.jobs.history.trigger',
        type: 'custom',
        customTemplateKey: 'triggerType',
        mobilePriority: 2,
      },
      {
        key: 'status',
        header: 'jobScheduler.jobs.col.status',
        type: 'custom',
        customTemplateKey: 'status',
        mobilePriority: 2,
      },
      {
        key: 'details',
        header: 'jobScheduler.jobs.history.details',
        type: 'custom',
        customTemplateKey: 'details',
        mobilePriority: 3,
      },
    ],
  };

  constructor() {
    effect(() => {
      const code = this.code();
      if (code !== this.previousCode) {
        this.previousCode = code;
        this.status.set(null);
        this.page.set({ page: 0, size: 10, totalElements: 0 });
      }
      if (code)
        this.load(
          code,
          0,
          untracked(() => this.status()),
          untracked(() => this.page().size),
        );
      else {
        this.sequence++;
        this.rows.set([]);
        this.loading.set(false);
        this.error.set(null);
      }
    });
  }

  protected onStatusChange(value: SelectValue): void {
    const status =
      typeof value === 'string' &&
      ['PENDING', 'RUNNING', 'SUCCESS', 'FAILED', 'SKIPPED', 'TIMEOUT', 'CANCELED'].includes(value)
        ? (value as JobRunStatus)
        : null;
    const query = queryForStatusChange(
      { page: this.page().page, size: this.page().size, status: this.status() },
      status,
    );
    this.status.set(query.status);
    const code = this.code();
    if (code) this.load(code, query.page, query.status, query.size);
  }

  protected onPage(page: TablePage): void {
    const code = this.code();
    if (code) this.load(code, page.page, this.status(), page.size);
  }

  protected retry(): void {
    const code = this.code();
    if (code) this.load(code, this.page().page, this.status());
  }

  protected close(): void {
    this.closed.emit();
  }

  private load(
    code: string,
    pageNumber: number,
    status: JobRunStatus | null,
    size = this.page().size,
  ): void {
    const sequence = ++this.sequence;
    this.loading.set(true);
    this.error.set(null);
    this.api
      .runs(code, { page: pageNumber, size, status })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (result) => {
          if (!isCurrentJobRunsResponse(sequence, this.sequence, code, this.code())) return;
          this.rows.set(result.items);
          this.page.set({
            page: result.page,
            size: result.size,
            totalElements: result.totalElements,
          });
          this.loading.set(false);
        },
        error: (error: unknown) => {
          if (!isCurrentJobRunsResponse(sequence, this.sequence, code, this.code())) return;
          this.error.set(extractErrorMessage(error) ?? 'jobScheduler.jobs.history.failed');
          this.loading.set(false);
        },
      });
  }
}
