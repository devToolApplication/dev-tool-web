import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  ElementRef,
  afterNextRender,
  effect,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { I18nService } from '@core/i18n/i18n.service';
import { BPMN_ADAPTER_FACTORY } from './bpmn-editor.adapter';
import type { BpmnEditorAdapter, BpmnEditorEvents, BpmnEditorOptions } from './bpmn-editor.adapter';
import { BPMN_LABEL_KEYS } from './bpmn-labels';
import type { FlowEdgePatch, FlowGraph, FlowNodePatch, NewFlowNode } from './bpmn-editor.models';
import { EMPTY_BPMN_PANEL } from './bpmn-editor.models';
import type { BpmnPanelContext } from './bpmn-editor.models';

@Component({
  selector: 'app-bpmn-editor',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './bpmn-editor.component.html',
  styleUrl: './bpmn-editor.component.css',
})
export class BpmnEditorComponent {
  readonly xml = input.required<string>();
  readonly readOnly = input(false);
  readonly markedIds = input<readonly string[]>([]);
  readonly panel = input<BpmnPanelContext>(EMPTY_BPMN_PANEL);

  readonly loaded = output<FlowGraph>();
  readonly edited = output<FlowGraph>();
  readonly selected = output<string | null>();
  readonly failed = output<void>();
  readonly promptRequested = output<{ readonly nodeId: string; readonly promptKey: string }>();
  readonly blockChosen = output<string>();

  private readonly host = viewChild<ElementRef<HTMLElement>>('host');
  private readonly propertiesHost = viewChild<ElementRef<HTMLElement>>('propertiesHost');
  private readonly createAdapter = inject(BPMN_ADAPTER_FACTORY);
  private readonly i18n = inject(I18nService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly adapter = signal<BpmnEditorAdapter | null>(null);
  private readonly viewReady = signal(false);
  protected readonly canvasLabel = computed(() => {
    this.i18n.language();
    return this.i18n.t('shared.bpmn.canvasLabel');
  });
  private syncQueue: Promise<void> = Promise.resolve();
  private currentXml: string | null = null;
  private currentReadOnly: boolean | null = null;
  private currentMarkedIds: readonly string[] = [];
  private currentLanguage: string | null = null;
  private currentPanel: BpmnPanelContext | null = null;
  private isImportFailed = false;
  private importError: unknown = null;
  private destroyed = false;

  constructor() {
    this.destroyRef.onDestroy(() => {
      this.destroyed = true;
      this.adapter()?.destroy();
      this.adapter.set(null);
    });
    afterNextRender(() => this.viewReady.set(true));
    effect(() => {
      if (!this.viewReady()) return;
      const host = this.host()?.nativeElement;
      const xml = this.xml();
      const readOnly = this.readOnly();
      const markedIds = this.markedIds();
      const language = this.i18n.language();
      const panel = this.panel();
      if (!host || this.destroyed) return;
      this.syncQueue = this.syncQueue
        .then(() => this.synchronize(host, xml, readOnly, markedIds, language, panel))
        .catch(() => undefined);
    });
  }

  async exportXml(): Promise<string> {
    const adapter = this.adapter();
    if (!adapter || this.isImportFailed) {
      throw this.importError ?? new Error('BPMN diagram is not ready');
    }
    return adapter.exportXml();
  }

  setBlock(id: string, node: NewFlowNode): void {
    this.adapter()?.setBlock(id, node);
  }

  updateNode(id: string, patch: FlowNodePatch): void {
    this.adapter()?.updateNode(id, patch);
  }

  updateEdge(id: string, patch: FlowEdgePatch): void {
    this.adapter()?.updateEdge(id, patch);
  }

  reconnect(edgeId: string, targetId: string): boolean {
    return this.adapter()?.reconnect(edgeId, targetId) ?? false;
  }

  startCreate(node: NewFlowNode, event: Event): void {
    this.adapter()?.startCreate(node, event);
  }

  select(id: string): void {
    this.adapter()?.select(id);
  }

  remove(id: string): void {
    this.adapter()?.remove(id);
  }

  undo(): void {
    this.adapter()?.undo();
  }

  zoom(action: 'in' | 'out' | 'fit'): void {
    this.adapter()?.zoom(action);
  }

  private async synchronize(
    host: HTMLElement,
    xml: string,
    readOnly: boolean,
    markedIds: readonly string[],
    language: string,
    panel: BpmnPanelContext,
  ): Promise<void> {
    if (this.destroyed) return;
    const activeAdapter = this.adapter();
    if (!activeAdapter) {
      await this.createAndImport(host, xml, readOnly, markedIds, language, panel, true);
      return;
    }
    if (readOnly !== this.currentReadOnly) {
      await this.recreate(host, xml, readOnly, markedIds, language, panel, activeAdapter);
      return;
    }
    if (!readOnly && panel !== this.currentPanel) {
      await this.recreate(
        host,
        xml,
        readOnly,
        markedIds,
        language,
        panel,
        activeAdapter,
        xml === this.currentXml,
      );
      return;
    }
    if (xml !== this.currentXml) {
      this.currentXml = xml;
      if (xml !== '') await this.importInto(activeAdapter, xml, true);
    }
    if (this.destroyed) return;
    if (!sameIds(this.currentMarkedIds, markedIds)) {
      this.currentMarkedIds = [...markedIds];
      try {
        activeAdapter.setMarkers(markedIds);
      } catch {
        return;
      }
    }
    if (language !== this.currentLanguage) {
      this.currentLanguage = language;
      try {
        activeAdapter.refreshLabels();
      } catch {
        return;
      }
    }
  }

  private async createAndImport(
    host: HTMLElement,
    xml: string,
    readOnly: boolean,
    markedIds: readonly string[],
    language: string,
    panel: BpmnPanelContext,
    emitLoaded: boolean,
  ): Promise<void> {
    let adapter: BpmnEditorAdapter;
    try {
      adapter = await this.createAdapter(host, this.options(readOnly, panel), this.events());
    } catch (error) {
      this.fail(error);
      return;
    }
    if (this.destroyed) {
      adapter.destroy();
      return;
    }
    this.adapter.set(adapter);
    this.currentReadOnly = readOnly;
    this.currentXml = xml;
    this.currentPanel = panel;
    if (xml !== '') await this.importInto(adapter, xml, emitLoaded);
    if (this.destroyed || this.isImportFailed) return;
    this.currentMarkedIds = [...markedIds];
    this.currentLanguage = language;
    try {
      adapter.setMarkers(markedIds);
    } catch {
      return;
    }
  }

  private async recreate(
    host: HTMLElement,
    xml: string,
    readOnly: boolean,
    markedIds: readonly string[],
    language: string,
    panel: BpmnPanelContext,
    current: BpmnEditorAdapter,
    preserveCurrent = true,
  ): Promise<void> {
    let preservedXml = preserveCurrent ? (this.currentXml ?? xml) : xml;
    if (preserveCurrent && !this.isImportFailed) preservedXml = await current.exportXml();
    if (this.destroyed) return;
    current.destroy();
    this.adapter.set(null);
    this.isImportFailed = false;
    this.importError = null;
    await this.createAndImport(host, preservedXml, readOnly, markedIds, language, panel, false);
  }

  private async importInto(
    adapter: BpmnEditorAdapter,
    xml: string,
    emitLoaded: boolean,
  ): Promise<void> {
    this.isImportFailed = false;
    this.importError = null;
    let graph: FlowGraph;
    try {
      graph = await adapter.importXml(xml);
    } catch (error) {
      this.fail(error);
      return;
    }
    if (this.destroyed) return;
    if (emitLoaded) this.loaded.emit(graph);
  }

  private options(readOnly: boolean, panel: BpmnPanelContext): BpmnEditorOptions {
    return {
      readOnly,
      propertiesHost: this.propertiesHost()?.nativeElement,
      panel,
      translate: (template) => {
        const key = BPMN_LABEL_KEYS[template];
        return key ? this.i18n.t(key) : template;
      },
    };
  }

  private events(): BpmnEditorEvents {
    return {
      changed: (graph) => this.edited.emit(graph),
      selected: (id) => this.selected.emit(id),
      promptRequested: (event) => this.promptRequested.emit(event),
      blockChosen: (blockKey) => this.blockChosen.emit(blockKey),
    };
  }

  private fail(error: unknown): void {
    if (this.destroyed) return;
    this.isImportFailed = true;
    this.importError = error;
    this.failed.emit();
  }
}

function sameIds(left: readonly string[], right: readonly string[]): boolean {
  return left.length === right.length && left.every((id, index) => id === right[index]);
}
