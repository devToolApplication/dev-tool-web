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
import { ViewportService } from '@core/browser/viewport.service';
import { BPMN_ADAPTER_FACTORY } from './bpmn-editor.adapter';
import type {
  BpmnEditorAdapter,
  BpmnEditorEvents,
  BpmnEditorOptions,
  BpmnElementMarker,
  BpmnElementOverlay,
} from './bpmn-editor.adapter';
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
  readonly elementMarkers = input<readonly BpmnElementMarker[]>([]);
  readonly overlays = input<readonly BpmnElementOverlay[]>([]);
  readonly panel = input<BpmnPanelContext>(EMPTY_BPMN_PANEL);

  readonly loaded = output<FlowGraph>();
  readonly edited = output<FlowGraph>();
  readonly selected = output<string | null>();
  readonly failed = output<void>();
  readonly promptRequested = output<{ readonly nodeId: string; readonly promptKey: string }>();
  readonly blockChosen = output<string>();

  private readonly host = viewChild<ElementRef<HTMLElement>>('host');
  private readonly desktopPropertiesHost =
    viewChild<ElementRef<HTMLElement>>('desktopPropertiesHost');
  private readonly createAdapter = inject(BPMN_ADAPTER_FACTORY);
  private readonly i18n = inject(I18nService);
  private readonly viewport = inject(ViewportService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly adapter = signal<BpmnEditorAdapter | null>(null);
  private readonly viewReady = signal(false);
  private readonly selectedElementId = signal<string | null>(null);
  private readonly drawerAttachmentVersion = signal(0);
  protected readonly isDesktop = this.viewport.isDesktop;
  readonly propertiesDrawerOpen = signal(false);
  protected readonly canvasLabel = computed(() => {
    this.i18n.language();
    return this.i18n.t('shared.bpmn.canvasLabel');
  });
  private syncQueue: Promise<void> = Promise.resolve();
  private currentXml: string | null = null;
  private currentReadOnly: boolean | null = null;
  private currentMarkedIds: readonly string[] = [];
  private currentElementMarkers: readonly BpmnElementMarker[] = [];
  private currentOverlays: readonly BpmnElementOverlay[] = [];
  private currentLanguage: string | null = null;
  private currentPanel: BpmnPanelContext | null = null;
  private currentPropertiesHost: HTMLElement | undefined;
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
      const elementMarkers = this.elementMarkers();
      const overlays = this.overlays();
      const language = this.i18n.language();
      const panel = this.panel();
      const drawerOpen = this.propertiesDrawerOpen();
      this.drawerAttachmentVersion();
      const propertiesHost = readOnly
        ? undefined
        : this.isDesktop()
          ? this.desktopPropertiesHost()?.nativeElement
          : drawerOpen
            ? (document.body.querySelector<HTMLElement>('[data-bpmn-properties-host]') ?? undefined)
            : undefined;
      if (!readOnly && !this.isDesktop() && drawerOpen && !propertiesHost && this.adapter()) return;
      if (!host || this.destroyed) return;
      this.syncQueue = this.syncQueue
        .then(() =>
          this.synchronize(
            host,
            xml,
            readOnly,
            markedIds,
            elementMarkers,
            overlays,
            language,
            panel,
            propertiesHost,
          ),
        )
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

  onPropertiesDrawerChange(open: boolean): void {
    this.propertiesDrawerOpen.set(open);
  }

  onPropertiesDrawerAttached(): void {
    this.drawerAttachmentVersion.update((version) => version + 1);
  }

  private async synchronize(
    host: HTMLElement,
    xml: string,
    readOnly: boolean,
    markedIds: readonly string[],
    elementMarkers: readonly BpmnElementMarker[],
    overlays: readonly BpmnElementOverlay[],
    language: string,
    panel: BpmnPanelContext,
    propertiesHost: HTMLElement | undefined,
  ): Promise<void> {
    if (this.destroyed) return;
    const activeAdapter = this.adapter();
    if (!activeAdapter) {
      await this.createAndImport(
        host,
        xml,
        readOnly,
        markedIds,
        elementMarkers,
        overlays,
        language,
        panel,
        propertiesHost,
        true,
      );
      return;
    }
    if (readOnly !== this.currentReadOnly) {
      await this.recreate(
        host,
        xml,
        readOnly,
        markedIds,
        elementMarkers,
        overlays,
        language,
        panel,
        propertiesHost,
        activeAdapter,
      );
      return;
    }
    if (!readOnly && panel !== this.currentPanel) {
      await this.recreate(
        host,
        xml,
        readOnly,
        markedIds,
        elementMarkers,
        overlays,
        language,
        panel,
        propertiesHost,
        activeAdapter,
        xml === this.currentXml,
      );
      return;
    }
    if (propertiesHost !== this.currentPropertiesHost) {
      if (propertiesHost) activeAdapter.attachPropertiesPanel(propertiesHost);
      else if (this.currentPropertiesHost) activeAdapter.detachPropertiesPanel();
      this.currentPropertiesHost = propertiesHost;
    }
    if (xml !== this.currentXml) {
      this.currentXml = xml;
      if (xml !== '') {
        await this.importInto(activeAdapter, xml, true);
        if (this.destroyed || this.isImportFailed) return;
        activeAdapter.setElementMarkers?.(elementMarkers);
        activeAdapter.setOverlays?.(overlays);
      }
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
    if (!sameElementMarkers(this.currentElementMarkers, elementMarkers)) {
      this.currentElementMarkers = [...elementMarkers];
      activeAdapter.setElementMarkers?.(elementMarkers);
    }
    if (!sameElementOverlays(this.currentOverlays, overlays)) {
      this.currentOverlays = [...overlays];
      activeAdapter.setOverlays?.(overlays);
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
    elementMarkers: readonly BpmnElementMarker[],
    overlays: readonly BpmnElementOverlay[],
    language: string,
    panel: BpmnPanelContext,
    propertiesHost: HTMLElement | undefined,
    emitLoaded: boolean,
  ): Promise<void> {
    let adapter: BpmnEditorAdapter;
    try {
      adapter = await this.createAdapter(
        host,
        this.options(readOnly, panel, propertiesHost),
        this.events(),
      );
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
    this.currentPropertiesHost = propertiesHost;
    this.currentElementMarkers = [...elementMarkers];
    this.currentOverlays = [...overlays];
    if (xml !== '') await this.importInto(adapter, xml, emitLoaded);
    if (this.destroyed || this.isImportFailed) return;
    const selectedElementId = propertiesHost ? this.selectedElementId() : null;
    if (selectedElementId) adapter.select(selectedElementId);
    this.currentMarkedIds = [...markedIds];
    this.currentLanguage = language;
    try {
      adapter.setMarkers(markedIds);
      adapter.setElementMarkers?.(elementMarkers);
      adapter.setOverlays?.(overlays);
    } catch {
      return;
    }
  }

  private async recreate(
    host: HTMLElement,
    xml: string,
    readOnly: boolean,
    markedIds: readonly string[],
    elementMarkers: readonly BpmnElementMarker[],
    overlays: readonly BpmnElementOverlay[],
    language: string,
    panel: BpmnPanelContext,
    propertiesHost: HTMLElement | undefined,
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
    await this.createAndImport(
      host,
      preservedXml,
      readOnly,
      markedIds,
      elementMarkers,
      overlays,
      language,
      panel,
      propertiesHost,
      false,
    );
    // preservedXml là bản đã xuất lại; so sánh lần sau phải theo input, nếu không sẽ nạp lại và mất lựa chọn.
    if (!this.destroyed && preserveCurrent) this.currentXml = xml;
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

  private options(
    readOnly: boolean,
    panel: BpmnPanelContext,
    propertiesHost: HTMLElement | undefined,
  ): BpmnEditorOptions {
    return {
      readOnly,
      propertiesHost,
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
      selected: (id) => {
        this.selectedElementId.set(id);
        this.selected.emit(id);
        if (!this.isDesktop()) this.propertiesDrawerOpen.set(id !== null);
      },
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

function sameElementMarkers(
  left: readonly BpmnElementMarker[],
  right: readonly BpmnElementMarker[],
): boolean {
  return (
    left.length === right.length &&
    left.every((item, index) => item.id === right[index]?.id && item.marker === right[index]?.marker)
  );
}

function sameElementOverlays(
  left: readonly BpmnElementOverlay[],
  right: readonly BpmnElementOverlay[],
): boolean {
  return (
    left.length === right.length &&
    left.every(
      (item, index) =>
        item.id === right[index]?.id &&
        item.label === right[index]?.label &&
        item.className === right[index]?.className &&
        item.position === right[index]?.position,
    )
  );
}
