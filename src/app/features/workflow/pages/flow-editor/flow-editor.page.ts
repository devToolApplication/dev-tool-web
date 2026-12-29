import { ChangeDetectionStrategy, Component, computed, effect, HostListener, inject, signal, untracked, viewChild } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { map } from 'rxjs';
import { PermissionService } from '@core/auth/permission.service';
import { I18nService } from '@core/i18n/i18n.service';
import { ToastService } from '@core/notifications/toast.service';
import { BpmnEditorComponent } from '@shared/ui/patterns/bpmn-editor/bpmn-editor.component';
import type { FlowNodePatch, NewFlowNode } from '@shared/ui/patterns/bpmn-editor/bpmn-editor.models';
import type { PageHeaderStatus } from '@shared/ui/layout/page-header/page-header.component';
import type { PaletteEntryVm } from './flow-editor.vm';
import { groupBlocks, toEdgePanelVm, toNodePanelVm, toPaletteEntries, toProblemLines, toValidationErrorLines } from './flow-editor.vm';
import { FlowEditorStore } from './flow-editor.store';
import { FlowEditorCommands } from './flow-editor.commands';
import type { HasUnsavedChanges } from '../../unsaved-changes.guard';
import { ViewportService } from '@core/browser/viewport.service';

@Component({
  selector: 'wf-flow-editor-page',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [FlowEditorStore, FlowEditorCommands],
  templateUrl: './flow-editor.page.html',
  styleUrl: './flow-editor.page.css',
})
export class FlowEditorPage implements HasUnsavedChanges {
  protected readonly store = inject(FlowEditorStore);
  protected readonly commands = inject(FlowEditorCommands);
  private readonly viewport = inject(ViewportService);
  protected readonly isDesktop = this.viewport.isDesktop;
  protected readonly isTabletUp = this.viewport.isTabletUp;
  private readonly route = inject(ActivatedRoute);
  private readonly permissions = inject(PermissionService);
  private readonly toast = inject(ToastService);
  private readonly i18n = inject(I18nService);
  private readonly editor = viewChild(BpmnEditorComponent);
  private readonly selectedId = signal<string | null>(null);
  protected readonly panelRenderKey = signal(0);
  private readonly paletteQuery = signal('');
  protected readonly paletteOpen = signal(false);
  protected readonly drawerOpen = signal(false);

  protected readonly key = toSignal(this.route.paramMap.pipe(map((params) => params.get('key') ?? '')), { initialValue: '' });
  protected readonly activeDetail = computed(() => {
    const detail = this.store.detail();
    return detail?.key === this.key() ? detail : null;
  });
  protected readonly pageLoading = computed(() => this.store.isLoading() ||
    (!this.store.loadError() && this.activeDetail() === null));
  protected readonly versionSubtitle = computed(() => {
    const version = this.activeDetail()?.publishedVersion;
    return version === null || version === undefined
      ? ''
      : this.i18n.t('workflow.editor.version.running').replace('{version}', String(version));
  });
  protected readonly pageStatus = computed<PageHeaderStatus | null>(() => {
    const detail = this.activeDetail();
    if (!detail) return null;
    return {
      label: detail.hasDraft ? 'workflow.flows.draft' : 'workflow.editor.published',
      variant: detail.hasDraft ? 'warning' : 'success',
    };
  });
  protected readonly editable = computed(() =>
    this.permissions.has('AI_AGENT_WORKFLOW_WRITE') && this.viewport.isTabletUp(),
  );
  protected readonly readOnly = computed(() => !this.editable());
  protected readonly markedIds = computed(() => this.store.problems()
    .map((problem) => problem.elementId)
    .filter((elementId): elementId is string => elementId !== null)
    .concat(this.store.validationErrors()
      .map((problem) => problem.field)
      .filter((elementId): elementId is string => elementId !== null))
    .filter((elementId, index, values) => values.indexOf(elementId) === index));
  protected readonly groups = computed(() => {
    const language = this.i18n.language();
    const entries = toPaletteEntries(this.store.blocks(), language, (key) => this.i18n.t(key));
    return groupBlocks(entries, this.paletteQuery());
  });
  protected readonly nodeVm = computed(() => {
    const graph = this.store.graph();
    const selectedId = this.selectedId();
    if (!graph || !selectedId) return null;
    return toNodePanelVm(selectedId, graph, this.store.blocks(), this.store.roles(), this.i18n.language(), (key) => this.i18n.t(key));
  });
  protected readonly edgeVm = computed(() => {
    const graph = this.store.graph();
    const selectedId = this.selectedId();
    if (!graph || !selectedId) return null;
    return toEdgePanelVm(selectedId, graph, this.store.blocks(), this.i18n.language(), (key) => this.i18n.t(key));
  });
  protected readonly problemLines = computed(() => {
    const graph = this.store.graph();
    const local = graph ? toProblemLines(this.store.problems(), graph, this.store.blocks(), this.i18n.language()) : [];
    return [...local, ...toValidationErrorLines(this.store.validationErrors())];
  });
  protected readonly drawerTitle = computed(() => this.paletteOpen()
    ? 'workflow.palette.title'
    : 'workflow.editor.inspector');

  constructor() {
    effect(() => {
      const key = this.key();
      if (key) untracked(() => this.store.load(key));
    });
    effect(() => this.commands.setEditor(this.editor()));
  }

  hasUnsavedChanges(): boolean {
    return this.store.isDirty();
  }

  confirmLeave(): Promise<boolean> {
    return this.commands.confirmLeave();
  }

  @HostListener('window:beforeunload', ['$event'])
  onBeforeUnload(event: BeforeUnloadEvent): void {
    if (!this.hasUnsavedChanges()) return;
    event.preventDefault();
    event.returnValue = '';
  }

  async saveDraft(): Promise<void> {
    await this.commands.saveDraft(this.editable());
  }

  async publish(): Promise<void> {
    await this.commands.publish(this.editable());
  }

  async discardDraft(): Promise<void> {
    await this.commands.discardDraft(this.editable());
  }

  async viewXml(): Promise<void> {
    await this.commands.viewXml();
  }

  async reloadConflict(): Promise<void> {
    await this.commands.reloadConflict();
  }

  undo(): void {
    if (!this.readOnly()) this.editor()?.undo();
  }

  setPaletteQuery(query: string): void {
    this.paletteQuery.set(query);
  }

  openPalette(): void {
    if (!this.editable()) return;
    this.paletteOpen.set(true);
    this.drawerOpen.set(true);
  }

  onPalettePick(pick: { readonly block: string; readonly event: Event }): void {
    if (!this.editable()) return;
    if (pick.event.type === 'dragstart') pick.event.preventDefault();
    const language = this.i18n.language();
    const entries: readonly PaletteEntryVm[] = toPaletteEntries(
      this.store.blocks(),
      language,
      (key) => this.i18n.t(key),
    );
    const entry = entries.find((candidate) => candidate.block === pick.block);
    if (!entry) return;
    const node: NewFlowNode = { kind: entry.kind, block: entry.block, name: entry.name };
    this.editor()?.startCreate(node, pick.event);
    this.paletteOpen.set(false);
    this.drawerOpen.set(false);
  }

  onSelected(id: string | null): void {
    this.selectedId.set(id);
    if (id && !this.isDesktop()) {
      this.paletteOpen.set(false);
      this.drawerOpen.set(true);
    }
  }

  onTargetChange(change: { readonly edgeId: string; readonly targetId: string }): void {
    if (!this.editable()) return;
    if (!this.editor()?.reconnect(change.edgeId, change.targetId)) {
      this.toast.error('workflow.editor.target.invalid');
      this.panelRenderKey.update((value) => value + 1);
    }
  }

  onBlockChosen(node: NewFlowNode): void {
    const nodeId = this.nodeVm()?.node.id;
    if (nodeId && this.editable()) this.editor()?.setBlock(nodeId, node);
  }

  onRoundsChange(change: { readonly gateId: string; readonly value: number }): void {
    this.commands.updateRounds(change, this.editable());
  }

  updateNode(id: string, patch: FlowNodePatch): void {
    this.commands.updateNode(id, patch, this.editable());
  }

  onEdgeWhenChange(change: { readonly edgeId: string; readonly when: string }): void {
    this.commands.updateEdgeCondition(change, this.editable());
  }

  removeElement(id: string): void {
    this.commands.remove(id, this.editable());
  }

  closeDrawer(): void {
    this.drawerOpen.set(false);
    this.paletteOpen.set(false);
  }

  onDrawerOpenChange(open: boolean): void {
    this.drawerOpen.set(open);
    if (!open) this.paletteOpen.set(false);
  }

  closeXmlDialog(open: boolean): void {
    this.commands.closeXmlDialog(open);
  }

  focusElement(elementId: string): void {
    this.editor()?.select(elementId);
  }

  zoom(action: 'in' | 'out' | 'fit'): void {
    this.editor()?.zoom(action);
  }

}
