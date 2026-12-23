import { ChangeDetectionStrategy, Component, DestroyRef, ViewContainerRef, afterNextRender, effect, inject, input, output, signal, viewChild } from '@angular/core';
import type { ComponentRef } from '@angular/core';
import type { DiagramEdge, DiagramNode } from './condition-diagram.models';
import type { VflowConditionDiagramAdapter } from './vflow-condition-diagram.adapter';

/**
 * Sơ đồ điều kiện (cây trái→phải) có thanh thu phóng. Adapter vẽ được nạp lười (`import()`)
 * để thư viện sơ đồ không nằm trong bundle khởi động. Input/output dùng kiểu của dự án.
 */
@Component({
  selector: 'app-condition-diagram',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  // Chừa khoảng dưới để nhãn nổi của ô nhập ngay sau không đè lên câu "chưa có điều kiện".
  styles: ':host { display: block; margin-bottom: 0.75rem; }',
  template: `
    <div class="flex flex-col gap-2">
      <div class="flex gap-1" role="toolbar" [attr.aria-label]="'app.conditionDiagram.toolbar' | translateContent">
        <app-button variant="secondary" size="sm" icon="pi pi-search-plus" [iconOnly]="true" label="app.conditionDiagram.zoomIn" ariaLabel="app.conditionDiagram.zoomIn" (buttonClick)="adapter()?.instance.zoomIn()" />
        <app-button variant="secondary" size="sm" icon="pi pi-search-minus" [iconOnly]="true" label="app.conditionDiagram.zoomOut" ariaLabel="app.conditionDiagram.zoomOut" (buttonClick)="adapter()?.instance.zoomOut()" />
        <app-button variant="secondary" size="sm" icon="pi pi-expand" [iconOnly]="true" label="app.conditionDiagram.fit" ariaLabel="app.conditionDiagram.fit" (buttonClick)="adapter()?.instance.fit()" />
      </div>
      @if (nodes().length === 0) {
        <p data-empty class="m-0 text-sm text-[var(--app-text-muted)]">{{ 'app.conditionDiagram.empty' | translateContent }}</p>
      }
      <div class="h-96 w-full overflow-hidden rounded-lg border border-[var(--app-input-border)]" [hidden]="nodes().length === 0">
        <ng-container #host />
      </div>
    </div>
  `,
})
export class ConditionDiagramComponent {
  readonly nodes = input<readonly DiagramNode[]>([]);
  readonly edges = input<readonly DiagramEdge[]>([]);
  readonly selectedId = input<string | null>(null);
  readonly nodeSelect = output<string>();

  private readonly host = viewChild.required('host', { read: ViewContainerRef });
  private readonly destroyRef = inject(DestroyRef);
  /** Signal để effect bên dưới theo dõi: adapter nạp lười nên xuất hiện sau lần chạy đầu. */
  protected readonly adapter = signal<ComponentRef<VflowConditionDiagramAdapter> | null>(null);
  private destroyed = false;

  constructor() {
    this.destroyRef.onDestroy(() => {
      this.destroyed = true;
      this.adapter()?.destroy();
    });
    afterNextRender(() => void this.load());
    effect(() => {
      const a = this.adapter();
      if (!a) return;
      a.setInput('nodes', this.nodes());
      a.setInput('edges', this.edges());
      a.setInput('selectedId', this.selectedId());
    });
  }

  private async load(): Promise<void> {
    const { VflowConditionDiagramAdapter } = await import('./vflow-condition-diagram.adapter');
    if (this.destroyed) return;
    const ref = this.host().createComponent(VflowConditionDiagramAdapter);
    ref.setInput('nodes', this.nodes());
    ref.setInput('edges', this.edges());
    ref.setInput('selectedId', this.selectedId());
    ref.instance.nodeSelect.subscribe((id) => this.nodeSelect.emit(id));
    this.adapter.set(ref);
    ref.changeDetectorRef.detectChanges();
  }
}
