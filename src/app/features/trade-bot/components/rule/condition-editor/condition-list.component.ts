import { ChangeDetectionStrategy, Component, computed, inject, input, output, signal } from '@angular/core';
import { I18nService } from '@core/i18n/i18n.service';
import type { CatalogEntry } from '../../../models/rule/rule.model';
import { addChild, duplicateNode, moveNode, removeNode } from '../../../models/setup/condition-tree';
import type { ConditionKind, ConditionNode } from '../../../models/setup/setup-draft.model';
import { conditionSentence, interpolate } from './condition-sentence';
import { containerFor, flattenRows, neighbourId, newNodeFor, type RowIssue } from './condition-list.vm';

/** Cây điều kiện dạng danh sách thụt lề (kiểu A): chọn dòng để sửa ở bảng bên cạnh. Lá thuần, phát cây mới qua `rootChange`. */
@Component({
  selector: 'tb-condition-list',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    :host { display: block; }
    .row { display: flex; align-items: center; gap: 0.25rem; border-radius: 0.5rem; border: 1px solid transparent; }
    .row[data-selected='true'] { background: var(--app-surface-soft); border-color: var(--app-primary); }
    .row-main { flex: 1; min-width: 0; text-align: left; padding: 0.5rem 0.625rem; background: none; border: 0; color: var(--app-text); cursor: pointer; }
    .row-main:focus-visible { outline: 2px solid var(--app-primary); outline-offset: -2px; border-radius: 0.5rem; }
    .alias { font-weight: 600; font-size: 0.8125rem; }
    .sentence { display: block; font-size: 0.75rem; color: var(--app-text-muted); overflow-wrap: anywhere; font-variant-numeric: tabular-nums; }
    .dot { width: 0.625rem; height: 0.625rem; border-radius: 9999px; background: var(--app-chart-danger); flex: none; }
    .actions { display: flex; flex: none; }
  `,
  template: `
    <div class="flex flex-col gap-3">
      <div class="flex flex-wrap items-end gap-2" data-toolbar>
        <div class="min-w-48 flex-1">
          <app-select label="tradeBot.setupCreate.list.evaluator" [options]="evaluatorOptions()" [value]="evaluator()" (valueChange)="setEvaluator($event)" />
        </div>
        <app-button icon="pi pi-plus" label="tradeBot.setupCreate.list.addCondition" [disabled]="!evaluator()" (buttonClick)="add('ATOMIC', evaluator() ?? '')" />
        <app-button variant="secondary" label="tradeBot.setupCreate.list.addAnd" (buttonClick)="add('GROUP', 'AND')" />
        <app-button variant="secondary" label="tradeBot.setupCreate.list.addOr" (buttonClick)="add('GROUP', 'OR')" />
        <app-button variant="secondary" label="tradeBot.setupCreate.list.addNot" (buttonClick)="add('NOT')" />
        <app-button variant="secondary" label="tradeBot.setupCreate.list.addSequence" (buttonClick)="add('SEQUENCE')" />
        <app-button variant="secondary" label="tradeBot.setupCreate.list.addRef" (buttonClick)="add('REF')" />
      </div>
      @if (!showTree()) {
        <!-- chỉ thanh công cụ -->
      } @else if (rows().length) {
        <ul role="tree" tabindex="0" class="m-0 flex list-none flex-col gap-1 p-0" [attr.aria-label]="'tradeBot.setupCreate.list.title' | translateContent" (keydown)="onKey($event)">
          @for (r of rows(); track r.node.id) {
            <li role="treeitem" [attr.aria-level]="r.depth + 1" [attr.aria-selected]="r.node.id === selectedId()" [style.margin-left.rem]="r.depth * 1.25">
              <div class="row" [attr.data-selected]="r.node.id === selectedId()">
                <button type="button" class="row-main" (click)="select.emit(r.node.id)">
                  <span class="alias">{{ r.node.alias }}</span>
                  <span class="sentence">{{ r.text }}</span>
                </button>
                @if (r.issue) {
                  <span class="dot" data-issue role="img" [attr.aria-label]="r.issue" [attr.title]="r.issue"></span>
                }
                <span class="actions">
                  <span data-action="up"><app-button variant="ghost" size="sm" icon="pi pi-arrow-up" [iconOnly]="true" label="tradeBot.setupCreate.list.up" ariaLabel="tradeBot.setupCreate.list.up" [disabled]="!r.canUp" (buttonClick)="move(r.node.id, -1)" /></span>
                  <span data-action="down"><app-button variant="ghost" size="sm" icon="pi pi-arrow-down" [iconOnly]="true" label="tradeBot.setupCreate.list.down" ariaLabel="tradeBot.setupCreate.list.down" [disabled]="!r.canDown" (buttonClick)="move(r.node.id, 1)" /></span>
                  <span data-action="duplicate"><app-button variant="ghost" size="sm" icon="pi pi-copy" [iconOnly]="true" label="tradeBot.setupCreate.list.duplicate" ariaLabel="tradeBot.setupCreate.list.duplicate" [disabled]="r.isRoot" (buttonClick)="duplicate(r.node.id)" /></span>
                  <span data-action="remove"><app-button variant="ghost" size="sm" icon="pi pi-trash" [iconOnly]="true" label="tradeBot.setupCreate.list.remove" ariaLabel="tradeBot.setupCreate.list.remove" [disabled]="r.isRoot" (buttonClick)="remove(r.node.id)" /></span>
                </span>
              </div>
            </li>
          }
        </ul>
      } @else {
        <p data-empty class="m-0 text-sm text-[var(--app-text-muted)]">{{ 'tradeBot.setupCreate.list.empty' | translateContent }}</p>
      }
    </div>
  `,
})
export class ConditionListComponent {
  private readonly i18n = inject(I18nService);

  readonly root = input<ConditionNode | null>(null);
  readonly catalog = input<readonly CatalogEntry[]>([]);
  readonly selectedId = input<string | null>(null);
  readonly issues = input<readonly RowIssue[]>([]);
  /** Chế độ sơ đồ ẩn cây nhưng vẫn cần thanh thêm điều kiện. */
  readonly showTree = input(true);
  readonly select = output<string>();
  readonly rootChange = output<ConditionNode | null>();

  protected readonly evaluator = signal<string | null>(null);
  protected readonly evaluatorOptions = computed(() => this.catalog().map((c) => ({ label: c.evaluator, value: c.evaluator })));
  protected readonly rows = computed(() =>
    flattenRows(this.root(), this.issues()).map((r) => {
      const s = conditionSentence(r.node, this.catalog());
      return { ...r, text: interpolate(this.i18n.t(s.key), s.values) };
    }),
  );

  /** Thêm nút mới vào nút đang chọn (hoặc cha của nó); cây rỗng thì tạo gốc AND chứa nút mới. */
  add(kind: ConditionKind, detail?: string): void {
    const root = this.root();
    const node = newNodeFor(kind, root, this.catalog(), detail);
    const target = containerFor(root, this.selectedId());
    if (!root || !target) {
      const created = newNodeFor('GROUP', null, this.catalog(), 'AND');
      this.rootChange.emit({ ...created, children: [node] });
      return;
    }
    this.rootChange.emit(addChild(root, target, node));
    this.select.emit(node.id);
  }

  protected setEvaluator(v: unknown): void {
    this.evaluator.set(typeof v === 'string' ? v : null);
  }

  remove(id: string): void {
    this.rootChange.emit(removeNode(this.root(), id));
  }

  duplicate(id: string): void {
    this.rootChange.emit(duplicateNode(this.root(), id));
  }

  move(id: string, delta: -1 | 1): void {
    this.rootChange.emit(moveNode(this.root(), id, delta));
  }

  protected onKey(e: KeyboardEvent): void {
    const delta = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0;
    if (delta === 0) return;
    e.preventDefault();
    const id = neighbourId(flattenRows(this.root(), []), this.selectedId(), delta);
    if (id) this.select.emit(id);
  }
}
