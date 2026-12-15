import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import type { CatalogEntry } from '../../../models/rule/rule.model';
import { SETUP_TIMEFRAMES, type ConditionNode } from '../../../models/setup/setup-draft.model';

export interface DetailIssue {
  readonly param: string | null;
  readonly message: string;
}

export interface RefOption {
  readonly code: string;
  readonly version: number;
}

export interface StepPatch {
  readonly index: number;
  readonly patch: { readonly alias?: string; readonly withinBars?: number };
}

/** Bảng sửa của nút đang chọn. `issues` là lỗi của riêng nút này. Phát bản vá (`nodeChange`/`stepChange`), không đổi cây. */
@Component({
  selector: 'tb-condition-detail',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (node(); as n) {
      <div class="flex flex-col gap-4">
        @for (m of nodeMessages(); track m) {
          <p class="m-0 text-sm text-[var(--app-control-danger-text)]" role="alert">{{ m }}</p>
        }
        <app-input-text label="tradeBot.setupCreate.detail.alias" [value]="n.alias" [required]="true" (valueChange)="setAlias($event ?? '')" />
        @switch (n.kind) {
          @case ('ATOMIC') {
            @if (entry(); as e) {
              <tb-param-form [entry]="e" [params]="n.params ?? {}" [issues]="paramIssues()" (paramsChange)="setParams($event)" />
            } @else {
              <p class="m-0 text-sm text-[var(--app-text-muted)]">{{ 'tradeBot.setupCreate.unknownEvaluator' | translateContent }}: {{ n.evaluator }}</p>
            }
            <app-select label="tradeBot.setupCreate.detail.timeframe" [options]="timeframeOptions" [value]="n.timeframe ?? null" [showClear]="true" (valueChange)="setTimeframe($event)" />
          }
          @case ('GROUP') {
            <app-select label="tradeBot.setupCreate.detail.operator" [options]="operatorOptions" [value]="n.operator ?? 'AND'" (valueChange)="setOperator($event)" />
          }
          @case ('NOT') {
            <p class="m-0 text-sm text-[var(--app-text-muted)]">{{ 'tradeBot.setupCreate.detail.notHint' | translateContent }}</p>
          }
          @case ('SEQUENCE') {
            @for (s of n.steps ?? []; track s.node.id; let i = $index) {
              <div data-step class="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <app-input-text label="tradeBot.setupCreate.detail.stepAlias" [value]="s.alias" (valueChange)="setStep(i, { alias: $event ?? '' })" />
                <app-input-number label="tradeBot.setupCreate.detail.withinBars" [min]="1" [step]="1" [value]="s.withinBars" (valueChange)="setStep(i, { withinBars: $event ?? 1 })" />
              </div>
            }
          }
          @case ('REF') {
            <div data-ref-select>
              <app-select label="tradeBot.setupCreate.detail.ref" [options]="refChoices()" [value]="n.ref || null" (valueChange)="setRef($event)" />
            </div>
            <app-input-number label="tradeBot.setupCreate.detail.version" [min]="1" [step]="1" [value]="n.version ?? 1" (valueChange)="setVersion($event)" />
          }
        }
      </div>
    } @else {
      <p data-empty class="m-0 text-sm text-[var(--app-text-muted)]">{{ 'tradeBot.setupCreate.detail.empty' | translateContent }}</p>
    }
  `,
})
export class ConditionDetailComponent {
  readonly node = input<ConditionNode | null>(null);
  readonly catalog = input<readonly CatalogEntry[]>([]);
  readonly issues = input<readonly DetailIssue[]>([]);
  readonly refOptions = input<readonly RefOption[]>([]);
  readonly nodeChange = output<Partial<ConditionNode>>();
  readonly stepChange = output<StepPatch>();

  protected readonly timeframeOptions = SETUP_TIMEFRAMES.map((t) => ({ label: t, value: t }));
  protected readonly operatorOptions = [{ label: 'AND', value: 'AND' }, { label: 'OR', value: 'OR' }];
  protected readonly entry = computed(() => this.catalog().find((c) => c.evaluator === this.node()?.evaluator) ?? null);
  protected readonly nodeMessages = computed(() => this.issues().filter((i) => i.param === null).map((i) => i.message));
  protected readonly paramIssues = computed(() => Object.fromEntries(this.issues().filter((i) => i.param !== null).map((i) => [i.param as string, i.message])));
  protected readonly refChoices = computed(() => [...new Set(this.refOptions().map((o) => o.code))].map((code) => ({ label: code, value: code })));

  setAlias(alias: string): void {
    this.nodeChange.emit({ alias });
  }
  setParams(params: Record<string, unknown>): void {
    this.nodeChange.emit({ params });
  }
  setTimeframe(v: unknown): void {
    this.nodeChange.emit({ timeframe: typeof v === 'string' ? v : undefined });
  }
  setOperator(v: unknown): void {
    this.nodeChange.emit({ operator: v === 'OR' ? 'OR' : 'AND' });
  }
  setStep(index: number, patch: StepPatch['patch']): void {
    this.stepChange.emit({ index, patch });
  }
  /** Chọn rule: version mặc định là bản mới nhất (lớn nhất) trong danh sách active. */
  setRef(code: unknown): void {
    if (typeof code !== 'string') return;
    const version = Math.max(1, ...this.refOptions().filter((o) => o.code === code).map((o) => o.version));
    this.nodeChange.emit({ ref: code, version });
  }
  setVersion(v: number | null): void {
    this.nodeChange.emit({ version: v ?? 1 });
  }
}
