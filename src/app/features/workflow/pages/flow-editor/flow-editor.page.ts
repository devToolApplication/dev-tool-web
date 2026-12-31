import { ChangeDetectionStrategy, Component, computed, effect, HostListener, inject, signal, untracked, viewChild } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { map } from 'rxjs';
import { PermissionService } from '@core/auth/permission.service';
import { I18nService } from '@core/i18n/i18n.service';
import { BpmnEditorComponent } from '@shared/ui/patterns/bpmn-editor/bpmn-editor.component';
import type { BpmnPanelBlock, BpmnPanelContext } from '@shared/ui/patterns/bpmn-editor/bpmn-editor.models';
import type { PageHeaderStatus } from '@shared/ui/layout/page-header/page-header.component';
import { toProblemLines, toValidationErrorLines } from './flow-editor.vm';
import { FlowEditorStore } from './flow-editor.store';
import { FlowEditorCommands } from './flow-editor.commands';
import type { HasUnsavedChanges } from '../../unsaved-changes.guard';
import { ViewportService } from '@core/browser/viewport.service';
import type { PromptDrawerContext } from '../../components/prompt-drawer/prompt-drawer.component';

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
  private readonly i18n = inject(I18nService);
  protected readonly language = this.i18n.language;
  private readonly editor = viewChild(BpmnEditorComponent);
  readonly promptRequested = signal<{ readonly nodeId: string; readonly promptKey: string } | null>(null);
  protected readonly selectedNodeId = signal<string | null>(null);
  protected readonly readOnlyPromptPickerOpen = signal(false);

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
  protected readonly promptCanEdit = computed(() => this.editable());
  protected readonly selectedPromptBlock = computed(() => {
    const nodeId = this.selectedNodeId();
    const node = nodeId === null ? undefined : this.store.graph()?.nodes.find((candidate) => candidate.id === nodeId);
    return this.store.blocks().find((block) => block.key === node?.block) ?? null;
  });
  protected readonly promptContext = computed<PromptDrawerContext | null>(() => {
    const request = this.promptRequested();
    if (!request) return null;
    const node = this.store.graph()?.nodes.find((candidate) => candidate.id === request.nodeId);
    const block = this.store.blocks().find((candidate) => candidate.key === node?.block);
    const language = this.i18n.language();
    const sharedBy = this.store.blocks()
      .filter((candidate) => candidate.prompts.some((prompt) => prompt.key === request.promptKey))
      .map((candidate) => candidate.name[language]);
    return {
      nodeId: request.nodeId,
      promptKey: request.promptKey,
      blockKey: block?.key ?? node?.block ?? '',
      service: block?.service ?? this.activeDetail()?.service ?? 'novel-translate-service',
      blockName: block?.name[language] ?? node?.name ?? request.nodeId,
      variables: block?.variables ?? [],
      sharedBy,
    };
  });
  protected readonly markedIds = computed(() => this.store.problems()
    .map((problem) => problem.elementId)
    .filter((elementId): elementId is string => elementId !== null)
    .concat(this.store.validationErrors()
      .map((problem) => problem.field)
      .filter((elementId): elementId is string => elementId !== null))
    .filter((elementId, index, values) => values.indexOf(elementId) === index));
  protected readonly panelContext = computed<BpmnPanelContext>(() => {
    const language = this.i18n.language();
    const blocks: Record<string, BpmnPanelBlock[]> = {};
    for (const block of this.store.blocks()) {
      const serviceLabel = this.i18n.t(`workflow.service.${block.service}`);
      const serviceName = serviceLabel.startsWith('workflow.service.')
        ? block.group[language]
        : serviceLabel;
      const serviceBlocks = blocks[serviceName] ?? [];
      serviceBlocks.push({
        key: block.key,
        service: block.service,
        name: block.name[language],
        usesAi: block.usesAi,
        defaultModelRole: block.defaultModelRole,
        needs: block.needs.map((item) => ({ key: item.key, label: item.label[language] })),
        gives: block.gives.map((item) => ({ key: item.key, label: item.label[language] })),
        prompts: block.prompts.map((prompt) => ({ key: prompt.key, name: prompt.name[language] })),
      });
      blocks[serviceName] = serviceBlocks;
    }
    return {
      blocks,
      modelsByBlock: this.store.modelsByBlock(),
      functions: this.store.functions(),
      labels: {
        bpmn: {
          General: this.i18n.t('workflow.properties.general'),
          Documentation: this.i18n.t('workflow.properties.documentation'),
          Name: this.i18n.t('workflow.properties.name'),
          Id: this.i18n.t('workflow.properties.id'),
          ID: this.i18n.t('workflow.properties.id'),
          'Element documentation': this.i18n.t('workflow.properties.documentation'),
        },
        ai: this.i18n.t('workflow.properties.ai'),
        aiTask: this.i18n.t('workflow.properties.aiTask'),
        prompt: this.i18n.t('workflow.properties.prompt'),
        block: this.i18n.t('workflow.properties.block'),
        provider: this.i18n.t('workflow.properties.provider'),
        maxWait: this.i18n.t('workflow.node.maxWait.label'),
        maxWaitOneDay: this.i18n.t('workflow.node.maxWait.oneDay'),
        maxWaitThreeDays: this.i18n.t('workflow.node.maxWait.threeDays'),
        maxWaitEightDays: this.i18n.t('workflow.node.maxWait.eightDays'),
        model: this.i18n.t('workflow.properties.model'),
        noModelsAvailable: this.i18n.t('workflow.properties.noModelsAvailable'),
        claude: this.i18n.t('workflow.providers.claude'),
        codex: this.i18n.t('workflow.providers.codex'),
        agy: this.i18n.t('workflow.providers.agy'),
        retryDelays: this.i18n.t('workflow.properties.retryDelays'),
        needs: this.i18n.t('workflow.properties.needs'),
        gives: this.i18n.t('workflow.properties.gives'),
        needsGives: this.i18n.t('workflow.properties.needsGives'),
        editPrompt: this.i18n.t('workflow.properties.editPrompt'),
        rounds: this.i18n.t('workflow.properties.rounds'),
        implementation: this.i18n.t('workflow.properties.implementation'),
        when: this.i18n.t('workflow.properties.when'),
        condition: this.i18n.t('workflow.properties.condition'),
        order: this.i18n.t('workflow.properties.order'),
        default: this.i18n.t('workflow.properties.default'),
        endBehavior: this.i18n.t('workflow.properties.endBehavior'),
        done: this.i18n.t('workflow.properties.done'),
        stop: this.i18n.t('workflow.properties.stop'),
        errorBoundary: this.i18n.t('workflow.properties.errorBoundary'),
      },
    };
  });
  protected readonly problemLines = computed(() => {
    const graph = this.store.graph();
    const local = graph ? toProblemLines(this.store.problems(), graph, this.store.blocks(), this.i18n.language()) : [];
    return [...local, ...toValidationErrorLines(
      this.store.validationErrors(),
      graph,
      this.store.blocks(),
      this.i18n.language(),
    )];
  });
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

  onPromptRequested(request: { readonly nodeId: string; readonly promptKey: string }): void {
    this.promptRequested.set(request);
  }

  onEditorSelection(nodeId: string | null): void {
    this.selectedNodeId.set(nodeId);
    this.readOnlyPromptPickerOpen.set(nodeId !== null && !this.editable() &&
      (this.selectedPromptBlock()?.prompts.length ?? 0) > 0);
  }

  requestReadOnlyPrompt(promptKey: string): void {
    const nodeId = this.selectedNodeId();
    if (nodeId) this.promptRequested.set({ nodeId, promptKey });
  }

  closePrompt(): void {
    this.promptRequested.set(null);
  }

  onBlockChosen(blockKey: string): void {
    this.store.blockChosen(blockKey);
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
