import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import type { OnInit } from '@angular/core';
import { ViewportService } from '@core/browser/viewport.service';
import { PermissionService } from '@core/auth/permission.service';
import { I18nService } from '@core/i18n/i18n.service';
import { FlowDiagramApiService } from '../../../../api/flow-diagram-api.service';
import type {
  FlowOption,
  PublishedFlowDiagram,
  StepRow,
  TokenUsageReport,
} from '../../../../models/token-usage.model';
import type { TableConfig } from '@shared/ui/patterns/table/table-config.model';
import { stepRows } from '../../../../models/token-usage.vm';
import { formatCompactTokens, formatTokenCount } from '../../../../models/token-usage.format';
import { diagramDecorations } from './flow-usage.vm';

@Component({
  selector: 'ai-flow-usage',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './flow-usage.component.html',
  styleUrl: './flow-usage.component.css',
})
export class FlowUsageComponent implements OnInit {
  private readonly api = inject(FlowDiagramApiService);
  private readonly permissions = inject(PermissionService);
  private readonly viewport = inject(ViewportService);
  private readonly i18n = inject(I18nService);
  readonly report = input.required<TokenUsageReport>();
  readonly flows = signal<readonly FlowOption[]>([]);
  readonly flowOptions = computed(() =>
    this.flows().map((flow) => ({ label: flow.name, value: flow.key })),
  );
  readonly selectedFlow = signal<FlowOption | null>(null);
  readonly diagram = signal<PublishedFlowDiagram | null>(null);
  readonly loading = signal(false);
  readonly error = signal<string | null>(null);
  readonly canViewDiagram = this.permissions.has('AI_AGENT_READ');
  private flowsLoaded = false;
  readonly rows = computed(() => {
    if (!this.canViewDiagram) {
      return this.report()
        .steps.map((step) => this.asRow(step))
        .sort(
          (left, right) => left.flowKey.localeCompare(right.flowKey) || right.total - left.total,
        );
    }
    const flowKey = this.selectedFlow()?.key;
    if (!flowKey) return [];
    const diagram = this.diagram();
    if (diagram) {
      const names = this.diagramNodeNames(diagram.xml, flowKey);
      return stepRows(this.report(), flowKey, [...names.keys()], names).current;
    }
    return this.report()
      .steps.filter((step) => step.flowKey === flowKey)
      .map((step) => this.asRow(step))
      .sort((left, right) => right.total - left.total);
  });
  readonly legacyRows = computed(() => {
    const flowKey = this.selectedFlow()?.key;
    const diagram = this.diagram();
    if (!flowKey || !diagram) return [];
    const names = this.diagramNodeNames(diagram.xml, flowKey);
    return stepRows(this.report(), flowKey, [...names.keys()], names).legacy;
  });
  readonly legacyStepNames = () =>
    this.legacyRows()
      .map((row) => row.stepName)
      .join(', ');
  readonly diagramRows = computed(() => {
    const diagram = this.diagram();
    const flowKey = this.selectedFlow()?.key;
    if (!diagram || !flowKey) return [];
    const rowsByStep = new Map(this.rows().map((row) => [row.stepKey, row]));
    return [...this.diagramNodeNames(diagram.xml, flowKey).keys()]
      .map((stepKey) => rowsByStep.get(stepKey))
      .filter((row): row is StepRow => row !== undefined);
  });
  readonly decorations = computed(() =>
    diagramDecorations(
      this.diagramRows(),
      this.text('aiAgent.tokenUsage.noUsage'),
      this.i18n.language(),
    ),
  );
  readonly diagramText = computed(() =>
    this.decorations().overlays.map((overlay, index) => {
      const separator = overlay.label.lastIndexOf(' · ');
      return {
        name: this.diagramRows()[index]?.stepName ?? overlay.id,
        total: separator < 0 ? '' : overlay.label.slice(0, separator),
        percentage: separator < 0 ? overlay.label : overlay.label.slice(separator + 3),
      };
    }),
  );
  readonly overlays = computed(() =>
    this.decorations().overlays.map((overlay) => {
      const positioned = {
        ...overlay,
        className: overlay.className ?? 'app-token-node--missing',
        position: 'below' as const,
      };
      if (this.viewport.isTabletUp() || !overlay.className) return positioned;
      const separator = overlay.label.lastIndexOf(' · ');
      return { ...positioned, label: overlay.label.slice(separator + 3) };
    }),
  );
  readonly tableConfig: TableConfig<StepRow> = {
    rowKey: (row) => row.stepKey,
    mobileLayout: 'cards',
    columns: [
      {
        key: 'stepName',
        header: 'aiAgent.tokenUsage.step',
        type: 'text',
        mobilePriority: 1,
        value: (row) => (this.canViewDiagram ? row.stepName : `${row.stepName} · ${row.flowKey}`),
      },
      {
        key: 'calls',
        header: 'aiAgent.tokenUsage.calls',
        type: 'number',
        align: 'end',
        mono: true,
        mobilePriority: 3,
        value: (row) => (row.calls ? formatTokenCount(row.calls, this.i18n.language()) : null),
      },
      {
        key: 'reruns',
        header: 'aiAgent.tokenUsage.reruns',
        type: 'number',
        align: 'end',
        mono: true,
        hideBelow: 'md',
        value: (row) => (row.reruns ? formatTokenCount(row.reruns, this.i18n.language()) : null),
      },
      {
        key: 'average',
        header: 'aiAgent.tokenUsage.averagePerCall',
        type: 'number',
        align: 'end',
        mono: true,
        hideBelow: 'md',
        value: (row) =>
          row.calls ? formatCompactTokens(Math.round(row.average), this.i18n.language()) : null,
      },
      {
        key: 'total',
        header: 'aiAgent.tokenUsage.total',
        type: 'number',
        align: 'end',
        mono: true,
        mobilePriority: 2,
        value: (row) => (row.total ? formatCompactTokens(row.total, this.i18n.language()) : null),
      },
      {
        key: 'percent',
        header: 'aiAgent.tokenUsage.share',
        type: 'text',
        align: 'end',
        mono: true,
        mobilePriority: 2,
        value: (row) => `${formatTokenCount(row.percent, this.i18n.language())}%`,
      },
    ],
    emptyTitle: 'aiAgent.tokenUsage.noSteps',
    emptyDescription: 'aiAgent.tokenUsage.noStepsDescription',
  };

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    if (this.flowsLoaded) return;
    if (!this.canViewDiagram) {
      this.flowsLoaded = true;
      this.selectedFlow.set(null);
      return;
    }
    this.flowsLoaded = true;
    this.loading.set(true);
    this.error.set(null);
    this.api.flows().subscribe({
      next: (flows) => {
        this.flows.set(flows);
        const selected = this.mostUsed(flows);
        this.loading.set(false);
        if (selected) this.selectFlow(selected.key);
      },
      error: (error: unknown) => {
        this.loading.set(false);
        this.flowsLoaded = false;
        this.error.set(this.errorText(error));
        const fallback = this.localFlowOptions();
        this.flows.set(fallback);
        this.selectedFlow.set(this.mostUsed(fallback));
      },
    });
  }

  selectFlow(key: string | number | boolean | null): void {
    if (typeof key !== 'string') return;
    const selected = this.flows().find((flow) => flow.key === key);
    if (!selected) return;
    this.selectedFlow.set(selected);
    this.diagram.set(null);
    this.error.set(null);
    if (!this.canViewDiagram) return;

    this.loading.set(true);
    this.api.diagram(key).subscribe({
      next: (diagram) => {
        this.diagram.set(diagram);
        this.loading.set(false);
      },
      error: (error: unknown) => {
        this.loading.set(false);
        this.error.set(this.errorText(error));
      },
    });
  }

  retryDiagram(): void {
    const selected = this.selectedFlow();
    if (selected) this.selectFlow(selected.key);
    else {
      this.flowsLoaded = false;
      this.load();
    }
  }

  private mostUsed(flows: readonly FlowOption[]): FlowOption | null {
    return (
      [...flows].sort((left, right) => this.flowTotal(right.key) - this.flowTotal(left.key))[0] ??
      null
    );
  }

  private localFlowOptions(): FlowOption[] {
    return [...new Set(this.report().steps.map((step) => step.flowKey))].map((key) => ({
      key,
      name: key,
      publishedVersion: 0,
    }));
  }

  private flowTotal(key: string): number {
    return this.report()
      .steps.filter((step) => step.flowKey === key)
      .reduce((sum, step) => sum + step.newInput + step.cachedInput + step.output, 0);
  }

  private asRow(step: TokenUsageReport['steps'][number]): StepRow {
    const total = step.newInput + step.cachedInput + step.output;
    const flowTotal = this.flowTotal(step.flowKey);
    return {
      ...step,
      total,
      percent: flowTotal === 0 ? 0 : Math.round((total / flowTotal) * 100),
      average: step.calls === 0 ? 0 : total / step.calls,
    };
  }

  private diagramNodeNames(xml: string, flowKey: string): Map<string, string> {
    if (typeof DOMParser === 'undefined') return new Map();
    const parsed = new DOMParser().parseFromString(xml, 'application/xml');
    if (parsed.querySelector('parsererror')) return new Map();
    const reported = new Set(
      this.report()
        .steps.filter((step) => step.flowKey === flowKey)
        .map((step) => step.stepKey),
    );
    return new Map([...parsed.getElementsByTagNameNS('*', 'serviceTask')]
      .filter(
        (node) => node.id && (node.getAttribute('dt:aiTask') === 'true' || reported.has(node.id)),
      )
      .map((node) => [node.id, node.getAttribute('name') || node.id]));
  }

  private errorText(error: unknown): string {
    if (typeof error === 'object' && error && 'status' in error) return String(error.status);
    return 'aiAgent.tokenUsage.diagramError';
  }

  displayError(): string {
    const error = this.error();
    if (!error) return '';
    if (error.startsWith('aiAgent.')) return this.i18n.t(error);
    return `${this.i18n.t('aiAgent.tokenUsage.diagramError')} (${error})`;
  }

  text(key: string): string {
    return this.i18n.t(key);
  }
}
