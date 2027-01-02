import { InjectionToken } from '@angular/core';
import { toFlowGraph } from './bpmn-graph';
import type { ModdleDefinitions } from './bpmn-graph';
import { DEVTOOL_MODDLE } from './dt-moddle';
import type { FlowEdgePatch, FlowGraph, FlowNodePatch, NewFlowNode } from './bpmn-editor.models';
import { BPMN_LABEL_KEYS } from './bpmn-labels';
import { AI_TASK_PROPERTIES_MODULE } from './properties/ai-task.provider';
import { END_EVENT_PROPERTIES_MODULE } from './properties/end-event.provider';
import { WAIT_EVENT_PROPERTIES_MODULE } from './properties/wait-event.provider';
import { FILTER_GROUPS_MODULE } from './properties/filter-groups.provider';
import { BPMN_EDITOR_PALETTE_MODULE } from './properties/bpmn-editor.palette';
import { ERROR_BOUNDARY_CONTEXT_PAD_MODULE } from './properties/error-boundary.context-pad';
import { SEQUENCE_FLOW_PROPERTIES_MODULE } from './properties/sequence-flow.provider';
import { SERVICE_TASK_PROPERTIES_MODULE } from './properties/service-task.provider';
import { EMPTY_BPMN_PANEL } from './bpmn-editor.models';
import type { BpmnPanelContext } from './bpmn-editor.models';

interface BpmnElement {
  readonly id: string;
  readonly type: string;
  readonly x?: number;
  readonly y?: number;
  readonly width?: number;
  readonly height?: number;
  readonly waypoints?: readonly { readonly x: number; readonly y: number }[];
  readonly source?: BpmnElement;
  readonly target?: BpmnElement;
  readonly businessObject: {
    set(name: string, value: unknown): void;
    readonly attachedToRef?: { readonly id: string };
    readonly default?: { readonly id: string };
    readonly provider?: string;
    readonly model?: string;
    readonly aiTask?: boolean;
    readonly modelRole?: string;
  };
}

interface BpmnInstance {
  get<T>(name: string): T;
  importXML(xml: string): Promise<unknown>;
  saveXML(options: { readonly format: boolean }): Promise<{ readonly xml?: string }>;
  getDefinitions(): ModdleDefinitions;
  destroy(): void;
}

interface BpmnPropertiesPanel {
  attachTo(container: HTMLElement): void;
  detach(): void;
}

interface BpmnConstructorOptions {
  readonly container: HTMLElement;
  readonly moddleExtensions: { readonly dt: typeof DEVTOOL_MODDLE };
  readonly additionalModules: readonly unknown[];
  readonly propertiesPanel?: { readonly parent: HTMLElement };
  readonly bpmnRenderer: {
    readonly defaultFillColor: string;
    readonly defaultStrokeColor: string;
    readonly defaultLabelColor: string;
  };
}

type BpmnConstructor = new (options: BpmnConstructorOptions) => BpmnInstance;

export interface BpmnLib {
  readonly Modeler: BpmnConstructor;
  readonly Viewer: BpmnConstructor;
  readonly propertiesModules?: readonly unknown[];
}

export interface BpmnEditorOptions {
  readonly readOnly: boolean;
  readonly translate: (template: string) => string;
  readonly propertiesHost?: HTMLElement;
  readonly panel?: BpmnPanelContext;
}

export interface BpmnEditorEvents {
  readonly changed: (graph: FlowGraph) => void;
  readonly selected: (id: string | null) => void;
  readonly promptRequested?: (event: {
    readonly nodeId: string;
    readonly promptKey: string;
  }) => void;
  readonly blockChosen?: (blockKey: string) => void;
}

export interface BpmnElementMarker {
  readonly id: string;
  readonly marker: string;
}

export interface BpmnElementOverlay {
  readonly id: string;
  readonly label: string;
  readonly className?: string;
  readonly position?: 'above' | 'below';
}

export type BpmnEditorAdapterFactory = (
  host: HTMLElement,
  options: BpmnEditorOptions,
  events: BpmnEditorEvents,
) => Promise<BpmnEditorAdapter>;

export const BPMN_ADAPTER_FACTORY = new InjectionToken<BpmnEditorAdapterFactory>(
  'BPMN_ADAPTER_FACTORY',
  {
    providedIn: 'root',
    factory: () => async (host, options, events) =>
      new BpmnEditorAdapter(await loadBpmnLib(), host, options, events),
  },
);

export async function loadBpmnLib(): Promise<BpmnLib> {
  const [modelerModule, viewerModule, propertiesPanelModule] = await Promise.all([
    import('bpmn-js/lib/Modeler'),
    import('bpmn-js/lib/NavigatedViewer'),
    import('bpmn-js-properties-panel'),
  ]);
  return {
    Modeler: modelerModule.default as unknown as BpmnConstructor,
    Viewer: viewerModule.default as unknown as BpmnConstructor,
    propertiesModules: [
      propertiesPanelModule.BpmnPropertiesPanelModule,
      propertiesPanelModule.BpmnPropertiesProviderModule,
      AI_TASK_PROPERTIES_MODULE,
      SERVICE_TASK_PROPERTIES_MODULE,
      SEQUENCE_FLOW_PROPERTIES_MODULE,
      END_EVENT_PROPERTIES_MODULE,
      WAIT_EVENT_PROPERTIES_MODULE,
      FILTER_GROUPS_MODULE,
      BPMN_EDITOR_PALETTE_MODULE,
      ERROR_BOUNDARY_CONTEXT_PAD_MODULE,
    ],
  };
}

const BPMN_TYPES: Readonly<Record<NewFlowNode['kind'], string>> = {
  task: 'bpmn:ServiceTask',
  userTask: 'bpmn:UserTask',
  gateway: 'bpmn:ExclusiveGateway',
  end: 'bpmn:EndEvent',
  wait: 'bpmn:IntermediateCatchEvent',
};

/** Host rộng hơn một thẻ bao ngoài nghĩa là trang đang cho cuộn ngang khung vẽ (màn hẹp). */
function hasNarrowerAncestor(host: HTMLElement, width: number): boolean {
  for (let element = host.parentElement; element; element = element.parentElement) {
    const ancestorWidth = element.getBoundingClientRect().width;
    if (ancestorWidth > 0 && ancestorWidth < width - 1) return true;
  }
  return false;
}

export class BpmnEditorAdapter {
  private readonly instance: BpmnInstance;
  private readonly markers = new Set<string>();
  private readonly elementMarkers = new Map<string, string>();
  private readonly overlayIds = new Set<string>();
  private destroyed = false;

  constructor(
    lib: BpmnLib,
    private readonly host: HTMLElement,
    options: BpmnEditorOptions,
    private readonly events: BpmnEditorEvents,
  ) {
    const Constructor = options.readOnly ? lib.Viewer : lib.Modeler;
    this.instance = new Constructor({
      container: this.host,
      moddleExtensions: { dt: DEVTOOL_MODDLE },
      ...(options.propertiesHost && !options.readOnly && lib.propertiesModules
        ? { propertiesPanel: { parent: options.propertiesHost } }
        : {}),
      additionalModules: [
        {
          translate: [
            'value',
            (template: string) => {
              const key = BPMN_LABEL_KEYS[template];
              return key
                ? options.translate(key)
                : options.panel?.labels.bpmn[template] || template;
            },
          ],
        },
        ...(!options.readOnly && lib.propertiesModules
          ? [
              { bpmnEditorPanel: ['value', options.panel ?? EMPTY_BPMN_PANEL] },
              {
                bpmnEditorPanelEvents: [
                  'value',
                  {
                    blockChosen: (blockKey: string) => this.events.blockChosen?.(blockKey),
                    promptRequested: (event: {
                      readonly nodeId: string;
                      readonly promptKey: string;
                    }) => this.events.promptRequested?.(event),
                  },
                ],
              },
              ...(lib.propertiesModules ?? []),
            ]
          : []),
      ],
      bpmnRenderer: {
        defaultFillColor: 'var(--app-surface)',
        defaultStrokeColor: 'var(--app-text)',
        defaultLabelColor: 'var(--app-text)',
      },
    });
    const eventBus = this.service<{
      on(
        name: string,
        priorityOrListener: number | ((event: BpmnEvent) => void),
        listener?: (event: BpmnEvent) => void,
      ): void;
    }>('eventBus');
    eventBus.on('commandStack.changed', () => {
      this.applyMarkers();
      this.applyElementMarkers();
      this.events.changed(toFlowGraph(this.instance.getDefinitions()));
    });
    eventBus.on('selection.changed', (event) =>
      this.events.selected(event.newSelection?.[0]?.id ?? null),
    );
    eventBus.on('create.end', 1500, (event) => {
      const waypoints = event.context?.target?.waypoints;
      if (!waypoints || waypoints.length < 2) return;
      let longestLength = -1;
      let midpoint: { readonly x: number; readonly y: number } | null = null;
      for (let index = 1; index < waypoints.length; index += 1) {
        const start = waypoints[index - 1];
        const end = waypoints[index];
        if (!start || !end) continue;
        const length = Math.hypot(end.x - start.x, end.y - start.y);
        if (length > longestLength) {
          longestLength = length;
          midpoint = { x: (start.x + end.x) / 2, y: (start.y + end.y) / 2 };
        }
      }
      if (midpoint) {
        event.x = midpoint.x;
        event.y = midpoint.y;
      }
    });
  }

  async importXml(xml: string): Promise<FlowGraph> {
    await this.instance.importXML(xml);
    this.applyMarkers();
    this.applyElementMarkers();
    this.fitCanvas();
    return toFlowGraph(this.instance.getDefinitions());
  }

  attachPropertiesPanel(container: HTMLElement): void {
    this.instance.get<BpmnPropertiesPanel>('propertiesPanel').attachTo(container);
  }

  detachPropertiesPanel(): void {
    this.instance.get<BpmnPropertiesPanel>('propertiesPanel').detach();
  }

  private fitCanvas(): void {
    try {
      const canvas = this.service<{
        viewbox(): {
          readonly inner: {
            readonly x: number;
            readonly y: number;
            readonly width: number;
            readonly height: number;
          };
          readonly outer: { readonly width: number; readonly height: number };
        };
        viewbox(refresh: false): {
          readonly inner: {
            readonly x: number;
            readonly y: number;
            readonly width: number;
            readonly height: number;
          };
          readonly outer: { readonly width: number; readonly height: number };
        };
        viewbox(box: {
          readonly x: number;
          readonly y: number;
          readonly width: number;
          readonly height: number;
        }): void;
      }>('canvas');
      const { inner, outer } = canvas.viewbox(false);
      if (inner.width <= 0 || inner.height <= 0 || outer.width <= 0 || outer.height <= 0) return;
      const hostBounds = this.host.getBoundingClientRect();
      const palette = this.host.querySelector<HTMLElement>('.djs-palette');
      const paletteWidth = palette && !palette.hidden ? palette.getBoundingClientRect().width : 0;
      const marginLeft = 16 + paletteWidth;
      const marginRight = 16;
      const marginTop = 16;
      const marginBottom = 64;
      const availableWidth = Math.max(1, outer.width - marginLeft - marginRight);
      const availableHeight = Math.max(1, outer.height - marginTop - marginBottom);
      const scale = Math.min(1, availableWidth / inner.width, availableHeight / inner.height);
      const contentWidth = inner.width * scale;
      const contentHeight = inner.height * scale;
      const leftAlign = hasNarrowerAncestor(this.host, hostBounds.width);
      const screenLeft = leftAlign ? marginLeft : marginLeft + (availableWidth - contentWidth) / 2;
      const screenTop = marginTop + (availableHeight - contentHeight) / 2;
      canvas.viewbox({
        x: inner.x - screenLeft / scale,
        y: inner.y - screenTop / scale,
        width: outer.width / scale,
        height: outer.height / scale,
      });
    } catch {
      return;
    }
  }

  async exportXml(): Promise<string> {
    const result = await this.instance.saveXML({ format: true });
    if (typeof result.xml !== 'string') throw new Error('bpmn-js did not return XML');
    return result.xml;
  }

  setBlock(id: string, node: NewFlowNode): void {
    const element = this.element(id);
    if (
      !element ||
      element.type === 'bpmn:IntermediateCatchEvent' ||
      element.type === 'bpmn:BoundaryEvent'
    )
      return;
    const type = BPMN_TYPES[node.kind];
    const updated =
      element.type === type
        ? element
        : this.service<{
            replaceElement(
              element: BpmnElement,
              replacement: { readonly type: string },
            ): BpmnElement;
          }>('bpmnReplace').replaceElement(element, { type });
    const properties: Record<string, string | number | null> = {
      name: node.name,
      'dt:block': node.block,
    };
    if (node.block === 'rounds') properties['dt:maxRounds'] = 5;
    this.service<{
      updateProperties(
        element: BpmnElement,
        properties: Record<string, string | number | null>,
      ): void;
    }>('modeling').updateProperties(updated, properties);
  }

  updateNode(id: string, patch: FlowNodePatch): void {
    const element = this.element(id);
    if (!element) return;
    const properties: Record<string, string | number | null> = {};
    if (patch.name !== undefined) properties['name'] = patch.name;
    if (patch.provider !== undefined) properties['dt:provider'] = patch.provider;
    if (patch.model !== undefined) properties['dt:model'] = patch.model;
    if (patch.modelRole !== undefined) properties['dt:modelRole'] = patch.modelRole;
    if (patch.retry !== undefined) properties['dt:retry'] = patch.retry;
    if (patch.maxRounds !== undefined) properties['dt:maxRounds'] = patch.maxRounds;
    if (patch.retryDelays !== undefined) properties['dt:retryDelays'] = patch.retryDelays;
    if (patch.maxWaitMinutes !== undefined) properties['dt:maxWaitMinutes'] = patch.maxWaitMinutes;
    this.service<{
      updateProperties(
        element: BpmnElement,
        properties: Record<string, string | number | null>,
      ): void;
    }>('modeling').updateProperties(element, properties);
  }

  updateEdge(id: string, patch: FlowEdgePatch): void {
    const element = this.element(id);
    if (!element) return;
    const properties: Record<string, unknown> = {};
    if (patch.name !== undefined) properties['name'] = patch.name;
    if (patch.when !== undefined) properties['dt:when'] = patch.when;
    if (patch.condition !== undefined) {
      properties['dt:condition'] = patch.condition;
      properties['dt:when'] = null;
    }
    if (patch.order !== undefined) properties['dt:order'] = patch.order;
    if (Object.keys(properties).length > 0) {
      this.service<{
        updateProperties(element: BpmnElement, properties: Record<string, unknown>): void;
      }>('modeling').updateProperties(element, properties);
    }

    const source = element.source;
    if (patch.isDefault === true && source) {
      this.service<{
        updateProperties(element: BpmnElement, properties: Record<string, unknown>): void;
      }>('modeling').updateProperties(source, { default: element.businessObject });
    } else if (patch.isDefault === false && source?.businessObject.default?.id === id) {
      this.service<{
        updateProperties(element: BpmnElement, properties: Record<string, unknown>): void;
      }>('modeling').updateProperties(source, { default: null });
    }
  }

  reconnect(edgeId: string, targetId: string): boolean {
    const edge = this.element(edgeId);
    const target = this.element(targetId);
    if (!edge || !target || !hasBounds(target)) return false;
    const allowed = this.service<{ allowed(action: string, context: unknown): boolean | null }>(
      'rules',
    ).allowed('connection.reconnect', { connection: edge, source: edge.source, target });
    if (!allowed) return false;
    this.service<{
      reconnectEnd(edge: BpmnElement, target: BpmnElement, point: { x: number; y: number }): void;
    }>('modeling').reconnectEnd(edge, target, {
      x: target.x + target.width / 2,
      y: target.y + target.height / 2,
    });
    return true;
  }

  startCreate(node: NewFlowNode, event: Event): void {
    if (
      node.kind === 'wait' &&
      toFlowGraph(this.instance.getDefinitions()).nodes.some(
        (candidate) => candidate.kind === 'wait',
      )
    ) {
      return;
    }
    const type = BPMN_TYPES[node.kind];
    const bpmnFactory = this.service<{
      create(
        type: string,
        properties: Readonly<Record<string, unknown>>,
      ): BpmnElement['businessObject'];
    }>('bpmnFactory');
    const businessObject = bpmnFactory.create(type, { name: node.name });
    businessObject.set('dt:block', node.block);
    if (node.block === 'rounds') businessObject.set('dt:maxRounds', 5);
    if (node.kind === 'wait') {
      businessObject.set('eventDefinitions', [
        bpmnFactory.create('bpmn:SignalEventDefinition', {}),
      ]);
    }
    const shape = this.service<{
      createShape(properties: {
        type: string;
        businessObject: BpmnElement['businessObject'];
      }): unknown;
    }>('elementFactory').createShape({ type, businessObject });
    if (event instanceof MouseEvent && event.type === 'click' && event.detail === 0) {
      const canvas = this.service<{
        getRootElement(): BpmnElement;
        viewbox(): {
          readonly inner: {
            readonly x: number;
            readonly y: number;
            readonly width: number;
            readonly height: number;
          };
        };
      }>('canvas');
      const viewbox = canvas.viewbox();
      const created = this.service<{
        createShape(
          shape: unknown,
          position: { readonly x: number; readonly y: number },
          parent: BpmnElement,
        ): BpmnElement;
      }>('modeling').createShape(
        shape,
        {
          x: viewbox.inner.x + viewbox.inner.width / 2,
          y: viewbox.inner.y + viewbox.inner.height + 80,
        },
        canvas.getRootElement(),
      );
      this.fitCanvas();
      this.service<{ select(element: BpmnElement): void }>('selection').select(created);
      return;
    }
    this.service<{ start(event: Event, shape: unknown): void }>('create').start(event, shape);
  }

  select(id: string): void {
    const element = this.element(id);
    if (!element) return;
    this.service<{ select(element: BpmnElement): void }>('selection').select(element);
    const canvas = this.service<{
      viewbox(): {
        readonly x: number;
        readonly y: number;
        readonly width: number;
        readonly height: number;
      };
      viewbox(box: {
        readonly x: number;
        readonly y: number;
        readonly width: number;
        readonly height: number;
      }): void;
    }>('canvas');
    if (!hasBounds(element)) return;
    const viewbox = canvas.viewbox();
    canvas.viewbox({
      x: element.x + element.width / 2 - viewbox.width / 2,
      y: element.y + element.height / 2 - viewbox.height / 2,
      width: viewbox.width,
      height: viewbox.height,
    });
  }

  remove(id: string): void {
    const element = this.element(id);
    if (
      !element ||
      element.type === 'bpmn:IntermediateCatchEvent' ||
      element.type === 'bpmn:BoundaryEvent'
    )
      return;
    const elements = [element];
    if (
      element.type === 'bpmn:Task' ||
      element.type === 'bpmn:ServiceTask' ||
      element.type === 'bpmn:UserTask'
    ) {
      const attachedBoundaries = this.service<{ getAll(): readonly BpmnElement[] }>(
        'elementRegistry',
      )
        .getAll()
        .filter(
          (candidate) =>
            candidate.type === 'bpmn:BoundaryEvent' &&
            candidate.businessObject.attachedToRef?.id === id,
        );
      elements.push(...attachedBoundaries);
    }
    this.service<{ removeElements(elements: readonly BpmnElement[]): void }>(
      'modeling',
    ).removeElements(elements);
  }

  undo(): void {
    this.service<{ undo(): void }>('commandStack').undo();
  }

  zoom(action: 'in' | 'out' | 'fit'): void {
    if (action === 'fit') {
      this.fitCanvas();
      return;
    }
    this.service<{ stepZoom(direction: number): void }>('zoomScroll').stepZoom(
      action === 'in' ? 1 : -1,
    );
  }

  setMarkers(ids: readonly string[]): void {
    const next = new Set(ids);
    for (const id of this.markers) {
      if (!next.has(id)) {
        try {
          if (this.element(id)) {
            this.service<{ removeMarker(id: string, marker: string): void }>('canvas').removeMarker(
              id,
              'app-bpmn-problem',
            );
          }
        } catch {
          continue;
        }
      }
    }
    this.markers.clear();
    for (const id of next) this.markers.add(id);
    this.applyMarkers();
  }

  setElementMarkers(markers: readonly BpmnElementMarker[]): void {
    const canvas = this.service<{
      addMarker(id: string, marker: string): void;
      removeMarker(id: string, marker: string): void;
    }>('canvas');
    for (const [id, marker] of this.elementMarkers) {
      try {
        if (this.element(id)) canvas.removeMarker(id, marker);
      } catch {
        continue;
      }
    }
    this.elementMarkers.clear();
    for (const item of markers) this.elementMarkers.set(item.id, item.marker);
    this.applyElementMarkers();
  }

  private applyElementMarkers(): void {
    const canvas = this.service<{
      addMarker(id: string, marker: string): void;
    }>('canvas');
    for (const [id, marker] of this.elementMarkers) {
      try {
        if (this.element(id)) canvas.addMarker(id, marker);
      } catch {
        continue;
      }
    }
  }

  setOverlays(overlays: readonly BpmnElementOverlay[]): void {
    const overlayService = this.service<{
      add(
        element: string,
        type: string,
        overlay: { html: HTMLElement; position: { top: number; left: number } },
      ): string;
      remove(id: string): void;
    }>('overlays');
    for (const id of this.overlayIds) {
      try {
        overlayService.remove(id);
      } catch {
        continue;
      }
    }
    this.overlayIds.clear();
    for (const overlay of overlays) {
      try {
        if (!this.element(overlay.id)) continue;
        const element = document.createElement('span');
        element.className = `app-bpmn-overlay ${overlay.className ?? ''}`.trim();
        element.textContent = overlay.label;
        this.overlayIds.add(
          overlayService.add(overlay.id, 'app-bpmn-run-overlay', {
            html: element,
            position: { top: overlay.position === 'below' ? 86 : -11, left: 8 },
          }),
        );
      } catch {
        continue;
      }
    }
  }

  refreshLabels(): void {
    this.service<{ fire(name: string): void }>('eventBus').fire('i18n.changed');
  }

  destroy(): void {
    if (this.destroyed) return;
    this.destroyed = true;
    this.instance.destroy();
  }

  private element(id: string): BpmnElement | undefined {
    return this.service<{ get(id: string): BpmnElement | undefined }>('elementRegistry').get(id);
  }

  private applyMarkers(): void {
    for (const id of this.markers) {
      try {
        if (!this.element(id)) continue;
        this.service<{ addMarker(id: string, marker: string): void }>('canvas').addMarker(
          id,
          'app-bpmn-problem',
        );
      } catch {
        continue;
      }
    }
  }

  private service<T>(name: string): T {
    return this.instance.get<T>(name);
  }
}

interface BpmnEvent {
  readonly newSelection?: readonly BpmnElement[];
  readonly context?: { readonly target?: BpmnElement };
  x?: number;
  y?: number;
}

function hasBounds(element: BpmnElement): element is BpmnElement & {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
} {
  return [element.x, element.y, element.width, element.height].every(
    (value) => typeof value === 'number' && Number.isFinite(value),
  );
}
