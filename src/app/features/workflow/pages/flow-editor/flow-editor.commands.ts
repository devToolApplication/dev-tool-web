import { Injectable, inject, signal } from '@angular/core';
import { ConfirmDialogService } from '@shared/ui/overlay/confirm-dialog/confirm-dialog.service';
import { BpmnEditorComponent } from '@shared/ui/patterns/bpmn-editor/bpmn-editor.component';
import { ToastService } from '@core/notifications/toast.service';
import { I18nService } from '@core/i18n/i18n.service';
import type { FlowNodePatch } from '@shared/ui/patterns/bpmn-editor/bpmn-editor.models';
import { FlowEditorStore } from './flow-editor.store';
import { toEdgePanelVm } from './flow-editor.vm';

@Injectable()
export class FlowEditorCommands {
  private readonly store = inject<FlowEditorStore>(FlowEditorStore);
  private readonly confirm = inject(ConfirmDialogService);
  private readonly toast = inject(ToastService);
  private readonly i18n = inject(I18nService);
  private editor: BpmnEditorComponent | null = null;

  readonly xmlText = signal('');
  readonly xmlDialogOpen = signal(false);

  setEditor(editor: BpmnEditorComponent | undefined): void {
    this.editor = editor ?? null;
  }

  hasUnsavedChanges(): boolean {
    return this.store.isDirty();
  }

  confirmLeave(): Promise<boolean> {
    if (!this.hasUnsavedChanges()) return Promise.resolve(true);
    return this.confirm.confirm({
      title: 'workflow.editor.leave.title',
      message: 'workflow.editor.leave.message',
      confirmText: 'workflow.editor.leave.confirm',
      variant: 'warning',
    });
  }

  async saveDraft(editable: boolean): Promise<void> {
    if (!editable || !this.store.canSave()) return;
    const xml = await this.exportXml();
    if (xml !== null) this.store.save(xml);
  }

  async publish(editable: boolean): Promise<void> {
    if (!editable || !this.store.canPublish()) return;
    const confirmed = await this.confirm.confirm({
      title: 'workflow.editor.publish.title',
      message: 'workflow.editor.publish.message',
      confirmText: 'workflow.editor.publish.confirm',
      variant: 'warning',
    });
    if (!confirmed) return;
    const xml = await this.exportXml();
    if (xml !== null) this.store.publish(xml);
  }

  async discardDraft(editable: boolean): Promise<void> {
    if (!editable || !this.store.detail() || this.store.isSaving()) return;
    const confirmed = await this.confirm.confirm({
      title: 'workflow.editor.discard.title',
      message: 'workflow.editor.discard.message',
      confirmText: 'workflow.editor.discard.confirm',
      variant: 'danger',
    });
    if (confirmed) this.store.discard();
  }

  async viewXml(): Promise<void> {
    const xml = await this.exportXml();
    if (xml === null) return;
    this.xmlText.set(xml);
    this.xmlDialogOpen.set(true);
  }

  async reloadConflict(): Promise<void> {
    const key = this.store.detail()?.key;
    if (!this.store.hasConflict() || !key) return;
    const confirmed = await this.confirm.confirm({
      title: 'workflow.editor.conflict.reloadTitle',
      message: 'workflow.editor.conflict.reloadMessage',
      confirmText: 'workflow.editor.conflict.reload',
      variant: 'warning',
    });
    if (confirmed) this.store.load(key);
  }

  closeXmlDialog(open: boolean): void {
    this.xmlDialogOpen.set(open);
  }

  updateNode(id: string, patch: FlowNodePatch, editable: boolean): void {
    if (editable) this.editor?.updateNode(id, patch);
  }

  updateEdgeCondition(change: { readonly edgeId: string; readonly when: string }, editable: boolean): void {
    if (!editable) return;
    const graph = this.store.graph();
    if (!graph) return;
    const edgeVm = toEdgePanelVm(change.edgeId, graph, this.store.blocks(), this.i18n.language(), (key) => this.i18n.t(key));
    const condition = edgeVm?.conditions.find((item) => item.value === change.when);
    this.editor?.updateEdge(change.edgeId, { when: change.when, name: condition?.label ?? change.when });
  }

  updateRounds(change: { readonly gateId: string; readonly value: number }, editable: boolean): void {
    if (!editable) return;
    this.editor?.updateNode(change.gateId, { maxRounds: change.value });
    const graph = this.store.graph();
    const overEdge = graph?.edges.find((edge) => edge.source === change.gateId && edge.when === 'over');
    if (!graph || !overEdge) return;
    const edgeName = this.i18n.t('workflow.routes.overName').replace('{rounds}', String(change.value));
    this.editor?.updateEdge(overEdge.id, { name: edgeName });
    const stopNode = graph.nodes.find((node) => node.id === overEdge.target);
    if (stopNode?.block === 'stop') {
      const stopName = this.i18n.t('workflow.routes.stopName').replace('{rounds}', String(change.value));
      this.editor?.updateNode(stopNode.id, { name: stopName });
    }
  }

  remove(id: string, editable: boolean): void {
    if (editable) this.editor?.remove(id);
  }

  private async exportXml(): Promise<string | null> {
    try {
      return await this.editor?.exportXml() ?? null;
    } catch {
      this.toast.error('workflow.editor.xml.failed');
      return null;
    }
  }
}
