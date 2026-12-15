import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import type { CatalogEntry } from '../../../models/rule/rule.model';
import { findNode, updateNode, updateStep } from '../../../models/setup/condition-tree';
import type { ConditionNode } from '../../../models/setup/setup-draft.model';
import type { DraftIssue } from '../../../stores/manual-setup.store';
import type { RefOption, StepPatch } from '../../../components/rule/condition-editor/condition-detail.component';
import { buildDiagram, nodeIssuesFor, rowIssues } from '../setup-create.vm';

export type ConditionMode = 'diagram' | 'list';

/** Khối điều kiện: chọn chế độ sơ đồ/danh sách và bảng sửa nút đang chọn. Mặc định theo bề rộng màn hình. */
@Component({
  selector: 'tb-condition-section',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="flex flex-col gap-4">
      <div class="flex items-center gap-2" role="group" [attr.aria-label]="'tradeBot.setupCreate.mode.label' | translateContent">
        <app-button size="sm" [variant]="mode() === 'diagram' ? 'primary' : 'secondary'" [pressed]="mode() === 'diagram'" label="tradeBot.setupCreate.mode.diagram" (buttonClick)="setMode('diagram')" />
        <app-button size="sm" [variant]="mode() === 'list' ? 'primary' : 'secondary'" [pressed]="mode() === 'list'" label="tradeBot.setupCreate.mode.list" (buttonClick)="setMode('list')" />
      </div>
      <div class="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div class="min-w-0">
          @if (mode() === 'diagram') {
            <app-condition-diagram [nodes]="diagram().nodes" [edges]="diagram().edges" [selectedId]="selectedId()" (nodeSelect)="onSelect($event)" />
          }
          <tb-condition-list [root]="root()" [catalog]="catalog()" [selectedId]="selectedId()" [issues]="rows()" [hidden]="mode() === 'diagram'" (select)="onSelect($event)" (rootChange)="rootChange.emit($event)" />
        </div>
        <div class="min-w-0">
          <tb-condition-detail [node]="selected()" [catalog]="catalog()" [issues]="detailIssues()" [refOptions]="refOptions()" (nodeChange)="onNodeChange($event)" (stepChange)="onStepChange($event)" />
        </div>
      </div>
    </div>
  `,
})
export class ConditionSectionComponent {
  readonly root = input<ConditionNode | null>(null);
  readonly catalog = input<readonly CatalogEntry[]>([]);
  readonly issues = input<readonly DraftIssue[]>([]);
  readonly refOptions = input<readonly RefOption[]>([]);
  /** Màn đủ rộng để vẽ sơ đồ (từ 1024px). */
  readonly wide = input(false);
  readonly rootChange = output<ConditionNode | null>();

  private readonly override = signal<ConditionMode | null>(null);
  private readonly _selectedId = signal<string | null>(null);
  protected readonly selectedId = this._selectedId.asReadonly();
  readonly mode = computed<ConditionMode>(() => this.override() ?? (this.wide() ? 'diagram' : 'list'));
  protected readonly diagram = computed(() => buildDiagram(this.root(), this.catalog(), this.issues()));
  protected readonly rows = computed(() => rowIssues(this.issues()));
  protected readonly selected = computed(() => {
    const id = this._selectedId();
    return id ? findNode(this.root(), id) : null;
  });
  protected readonly detailIssues = computed(() => nodeIssuesFor(this.issues(), this._selectedId()));

  setMode(m: ConditionMode): void {
    this.override.set(m);
  }

  onSelect(id: string): void {
    this._selectedId.set(id);
  }

  onNodeChange(patch: Partial<ConditionNode>): void {
    const id = this._selectedId();
    if (id) this.rootChange.emit(updateNode(this.root(), id, patch));
  }

  onStepChange(e: StepPatch): void {
    const id = this._selectedId();
    if (id) this.rootChange.emit(updateStep(this.root(), id, e.index, e.patch));
  }
}
