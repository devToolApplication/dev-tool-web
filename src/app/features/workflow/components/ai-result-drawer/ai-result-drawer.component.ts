import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  linkedSignal,
  output,
  signal,
} from '@angular/core';
import { I18nService } from '@core/i18n/i18n.service';
import type { KeyValueItem } from '@shared/ui/data-display/key-value-list/key-value-list.component';
import type { BadgeVariant } from '@shared/ui/data-display/badge/badge.component';
import type { TableConfig } from '@shared/ui/patterns/table/table-config.model';
import { formatDateTime } from '@shared/utils/date-time';
import type { WorkflowTaskDto } from '@core/integrations/workflow-run-history/workflow-run-history.dto';
import { formatTokenCount, readTokenUsage } from '../../models/token-usage';
import { formatTaskDuration, toResultView } from './result-views';
import type { ReviewView, TranslationView } from './result-views';

interface ResultTableRow {
  readonly id: string;
  readonly values: readonly string[];
}

interface ResultTable {
  readonly headers: readonly string[];
  readonly rows: readonly ResultTableRow[];
}

type ResultMode = 'translation' | 'review' | 'table' | 'text' | 'json' | 'missing';

@Component({
  selector: 'wf-ai-result-drawer',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './ai-result-drawer.component.html',
  styleUrl: './ai-result-drawer.component.css',
})
export class AiResultDrawerComponent {
  private readonly i18n = inject(I18nService);
  readonly open = input(false);
  readonly runId = input.required<string>();
  readonly taskId = input.required<string>();
  readonly title = input.required<string>();
  readonly block = input<string | null>(null);
  readonly task = input<WorkflowTaskDto | null>(null);
  readonly loading = input(false);
  readonly expired = input(false);
  readonly error = input<string | null>(null);
  readonly close = output<void>();
  readonly retry = output<void>();

  protected readonly activeTab = linkedSignal<'result' | 'prompt' | 'json'>(() => {
    this.taskId();
    return 'result';
  });
  protected readonly expandedRows = signal<Readonly<Record<string, number>>>({});
  protected readonly dateTime = formatDateTime;
  protected readonly resultView = computed(() => {
    const task = this.task();
    return task
      ? toResultView(this.block() ?? '', task.result, task.prompt ?? '', task.input)
      : null;
  });
  protected readonly resultMode = computed<ResultMode>(() => {
    const task = this.task();
    if (!task || this.isEmpty(task.result)) return task?.rawText ? 'text' : 'missing';
    if (this.resultView()?.type === 'translation') return 'translation';
    if (this.resultView()?.type === 'review') return 'review';
    if (typeof task.result === 'string') return 'text';
    if (Array.isArray(task.result) && task.result.every(isFlatRecord)) return 'table';
    if (isFlatRecord(task.result)) return 'table';
    return 'json';
  });
  protected readonly taskRunning = computed(() => {
    const status = this.task()?.status;
    return (
      status === 'PENDING' || status === 'QUEUED' || status === 'RUNNING' || status === 'STARTED'
    );
  });
  protected readonly reviewCounts = computed<
    readonly { severity: 'BLOCKER' | 'MAJOR' | 'MINOR'; count: number; variant: BadgeVariant }[]
  >(() => {
    const issues = this.reviewView()?.issues ?? [];
    return (['BLOCKER', 'MAJOR', 'MINOR'] as const).map((severity) => ({
      severity,
      count: issues.filter((issue) => issue.severity === severity).length,
      variant: severity === 'BLOCKER' ? 'danger' : severity === 'MAJOR' ? 'warning' : 'info',
    }));
  });
  protected readonly resultTable = computed<ResultTable>(() => {
    const task = this.task();
    const view = this.resultView();
    if (view?.type === 'translation') return this.translationTable(view);
    if (view?.type === 'review') return this.reviewTable(view);
    if (Array.isArray(task?.result) && task.result.every(isRecord)) {
      const records = task.result as readonly Record<string, unknown>[];
      const headers = [...new Set(records.flatMap((item) => Object.keys(item)))];
      return {
        headers,
        rows: records.map((item, index) => ({
          id: `${String(item['id'] ?? 'row')}:${index}`,
          values: headers.map((header) => valueText(item[header])),
        })),
      };
    }
    if (isRecord(task?.result)) {
      const entries = Object.entries(task.result);
      return {
        headers: ['workflow.runs.aiResult.field', 'workflow.runs.aiResult.value'],
        rows: entries.map(([key, value]) => ({ id: key, values: [key, valueText(value)] })),
      };
    }
    return { headers: [], rows: [] };
  });
  protected readonly tableConfig = computed<TableConfig<ResultTableRow>>(() => ({
    rowKey: (row) => row.id,
    mobileLayout: 'cards',
    columns: this.resultTable().headers.map((header, index) => ({
      key: String(index),
      header,
      type: 'text',
      value: (row) => row.values[index] ?? '',
      mobilePriority:
        this.resultView()?.type === 'review'
          ? (Math.min(index + 1, 3) as 1 | 2 | 3)
          : index < 3
            ? ((index + 1) as 1 | 2 | 3)
            : undefined,
      mono: index === 0,
    })),
  }));
  protected readonly visibleRows = computed(() => {
    const key = this.rowCountKey();
    const count = this.expandedRows()[key] ?? 200;
    return this.resultTable().rows.slice(0, count);
  });
  protected readonly hasMoreRows = computed(
    () => this.visibleRows().length < this.resultTable().rows.length,
  );
  protected readonly metadata = computed<KeyValueItem[]>(() => {
    const task = this.task();
    if (!task) return [];
    return [
      {
        label: 'workflow.runs.aiResult.status',
        value: this.statusLabel(task.status),
        type: 'badge',
        variant: this.statusVariant(task.status),
      },
      { label: 'workflow.runs.aiResult.runId', value: this.runId(), type: 'copyable' },
      { label: 'workflow.runs.aiResult.provider', value: task.provider },
      { label: 'workflow.runs.aiResult.model', value: task.model },
      {
        label: 'workflow.runs.aiResult.createdAt',
        value: task.createdAt ? this.dateTime(task.createdAt) : null,
      },
      {
        label: 'workflow.runs.aiResult.startedAt',
        value: task.startedAt ? this.dateTime(task.startedAt) : null,
      },
      {
        label: 'workflow.runs.aiResult.finishedAt',
        value: task.finishedAt ? this.dateTime(task.finishedAt) : null,
      },
      {
        label: 'workflow.runs.aiResult.duration',
        value: formatTaskDuration(task.startedAt, task.finishedAt),
      },
      ...(task.errorCode
        ? [{ label: 'workflow.runs.aiResult.errorCode', value: task.errorCode }]
        : []),
      ...(task.errorMessage
        ? [{ label: 'workflow.runs.aiResult.errorMessage', value: task.errorMessage }]
        : []),
    ];
  });
  protected readonly usageMetrics = computed<KeyValueItem[]>(() => {
    const usage = readTokenUsage(this.task()?.usage);
    const language = this.i18n.language();
    const format = (value: number | undefined) =>
      value === undefined ? '—' : formatTokenCount(value, language);
    return [
      { label: 'workflow.runs.token.input', value: format(usage?.inputTokens) },
      { label: 'workflow.runs.token.cachedInput', value: format(usage?.cachedInputTokens) },
      { label: 'workflow.runs.token.output', value: format(usage?.outputTokens) },
      {
        label: 'workflow.runs.token.resultTotal',
        value: format(usage ? usage.inputTokens + usage.outputTokens : undefined),
      },
    ];
  });

  selectTab(value: string): void {
    if (value === 'result' || value === 'prompt' || value === 'json') this.activeTab.set(value);
  }

  showMore(): void {
    const key = this.rowCountKey();
    this.expandedRows.update((counts) => ({ ...counts, [key]: (counts[key] ?? 200) + 200 }));
  }

  async copyPrompt(): Promise<void> {
    const prompt = this.task()?.prompt;
    if (prompt === null || prompt === undefined) return;
    try {
      await navigator.clipboard.writeText(prompt);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = prompt;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      textarea.remove();
    }
  }

  protected rawResult(): unknown {
    const task = this.task();
    return task?.result ?? task?.rawText ?? null;
  }

  protected rawText(): string {
    return this.task()?.rawText ?? '';
  }

  protected promptText(): string {
    return this.task()?.prompt ?? '';
  }

  protected rowCountKey(): string {
    return `${this.runId()}:${this.taskId()}`;
  }

  protected translationView(): TranslationView | null {
    const view = this.resultView();
    return view?.type === 'translation' ? view : null;
  }

  protected reviewView(): ReviewView | null {
    const view = this.resultView();
    return view?.type === 'review' ? view : null;
  }

  private translationTable(view: TranslationView): ResultTable {
    return {
      headers: [
        'workflow.runs.aiResult.sentenceId',
        'workflow.runs.aiResult.source',
        'workflow.runs.aiResult.translation',
      ],
      rows: view.rows.map((row) => ({
        id: row.id,
        values: [row.id, row.source ?? '', row.translated],
      })),
    };
  }

  private reviewTable(view: ReviewView): ResultTable {
    return {
      headers: [
        'workflow.runs.aiResult.sentenceId',
        'workflow.runs.aiResult.severity',
        'workflow.runs.aiResult.feedback',
        'workflow.runs.aiResult.source',
        'workflow.runs.aiResult.translation',
      ],
      rows: view.issues.map((issue, index) => ({
        id: `${issue.segmentId}:${index}`,
        values: [
          issue.segmentId,
          issue.severity,
          issue.note,
          issue.source ?? '',
          issue.translated ?? '',
        ],
      })),
    };
  }

  private isEmpty(value: unknown): boolean {
    return (
      value == null ||
      (Array.isArray(value) && value.length === 0) ||
      (isRecord(value) && Object.keys(value).length === 0) ||
      value === ''
    );
  }

  private statusLabel(status: string): string {
    if (['PENDING', 'QUEUED', 'STARTED'].includes(status))
      return 'workflow.runs.aiResult.status.RUNNING';
    if (status === 'CANCELED') return 'workflow.runs.aiResult.status.CANCELED';
    if (status === 'TIMED_OUT') return 'workflow.runs.aiResult.status.TIMED_OUT';
    return ['COMPLETED', 'RUNNING', 'FAILED', 'CANCELLED'].includes(status)
      ? `workflow.runs.aiResult.status.${status}`
      : 'workflow.runs.aiResult.status.UNKNOWN';
  }

  private statusVariant(status: string): 'success' | 'warning' | 'danger' | 'muted' {
    if (status === 'COMPLETED') return 'success';
    if (['PENDING', 'QUEUED', 'STARTED', 'RUNNING'].includes(status)) return 'warning';
    if (status === 'FAILED' || status === 'TIMED_OUT') return 'danger';
    return 'muted';
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isFlatRecord(value: unknown): value is Record<string, unknown> {
  return (
    isRecord(value) &&
    Object.values(value).every(
      (item) => item == null || ['string', 'number', 'boolean'].includes(typeof item),
    )
  );
}

function valueText(value: unknown): string {
  if (typeof value === 'string') return value;
  if (value == null) return '';
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  try {
    return JSON.stringify(value, null, 2);
  } catch {
    return String(value);
  }
}
