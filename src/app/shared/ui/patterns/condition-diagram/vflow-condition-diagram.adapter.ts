import { ChangeDetectionStrategy, Component, computed, input, output, viewChild } from '@angular/core';
import { Vflow, VflowComponent, createEdges, createNodes } from 'ngx-vflow';
import { layoutTree } from './condition-diagram.layout';
import type { DiagramEdge, DiagramNode } from './condition-diagram.models';

/**
 * Adapter duy nhất import `ngx-vflow`. Nhận/phát kiểu của dự án (`DiagramNode`, id chuỗi);
 * kiểu của thư viện không lọt ra ngoài file này.
 */
@Component({
  selector: 'app-vflow-condition-diagram',
  standalone: true,
  imports: [Vflow],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    :host { display: block; width: 100%; height: 100%; --v-focus: var(--app-primary); --v-background: transparent; }
    .node { box-sizing: border-box; min-width: 9rem; max-width: 12rem; padding: 0.5rem 0.75rem; border-radius: 0.5rem; border: 1px solid var(--app-input-border); background: var(--app-surface); color: var(--app-text); cursor: pointer; }
    .node[data-kind='AND'], .node[data-kind='OR'], .node[data-kind='SEQUENCE'] { border-color: var(--app-primary); background: var(--app-surface-soft); }
    .node[data-selected='true'] { outline: 2px solid var(--app-primary); outline-offset: 1px; }
    .node[data-invalid='true'] { border-color: var(--app-chart-danger); }
    .title { display: block; font-size: 0.8125rem; font-weight: 600; overflow-wrap: anywhere; }
    .sub { display: block; font-size: 0.75rem; color: var(--app-text-muted); overflow-wrap: anywhere; font-variant-numeric: tabular-nums; }
  `,
  template: `
    <vflow #flow [nodes]="flowNodes()" [edges]="flowEdges()" [nodesDraggable]="false" (initialized)="flow.fitView({ maxZoom: 1 })">
      <ng-template let-ctx vNode>
        <div
          class="node"
          role="button"
          tabindex="0"
          [attr.data-kind]="ctx.data().kind"
          [attr.data-selected]="ctx.data().id === selectedId()"
          [attr.data-invalid]="ctx.data().invalid"
          [attr.aria-pressed]="ctx.data().id === selectedId()"
          [attr.aria-label]="ctx.data().title + ' ' + ctx.data().subtitle"
          (click)="nodeSelect.emit(ctx.data().id)"
          (keydown.enter)="nodeSelect.emit(ctx.data().id)"
          (keydown.space)="$event.preventDefault(); nodeSelect.emit(ctx.data().id)"
        >
          <span class="title">{{ ctx.data().title }}</span>
          <span class="sub">{{ ctx.data().subtitle }}</span>
        </div>
      </ng-template>
      <ng-template let-ctx vEdge>
        <svg:path [attr.d]="ctx.path()" fill="none" stroke="var(--app-input-border)" stroke-width="1.5" />
      </ng-template>
    </vflow>
  `,
})
export class VflowConditionDiagramAdapter {
  readonly nodes = input<readonly DiagramNode[]>([]);
  readonly edges = input<readonly DiagramEdge[]>([]);
  readonly selectedId = input<string | null>(null);
  readonly nodeSelect = output<string>();

  private readonly flow = viewChild(VflowComponent);

  protected readonly flowNodes = computed(() => {
    const pos = layoutTree(this.nodes(), this.edges());
    return createNodes(this.nodes().map((n) => ({ id: n.id, point: pos[n.id] ?? { x: 0, y: 0 }, data: n })));
  });
  protected readonly flowEdges = computed(() => createEdges(this.edges().map((e) => ({ id: e.id, source: e.source, target: e.target }))));

  zoomIn(): void {
    void this.flow()?.zoomIn();
  }
  zoomOut(): void {
    void this.flow()?.zoomOut();
  }
  fit(): void {
    void this.flow()?.fitView({ maxZoom: 1 });
  }
}
