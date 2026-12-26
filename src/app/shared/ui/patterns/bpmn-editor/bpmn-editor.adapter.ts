import { InjectionToken } from '@angular/core';
import { toFlowGraph } from './bpmn-graph';
import type { ModdleDefinitions } from './bpmn-graph';
import { DEVTOOL_MODDLE } from './dt-moddle';
import type { FlowEdgePatch, FlowGraph, FlowNodePatch, NewFlowNode } from './bpmn-editor.models';
import { BPMN_LABEL_KEYS } from './bpmn-labels';

interface BpmnElement {
  readonly id: string;
  readonly type: string;
  readonly x?: number;
  readonly y?: number;
  readonly width?: number;
  readonly height?: number;
  readonly source?: BpmnElement;
  readonly target?: BpmnElement;
  readonly businessObject: { set(name: string, value: string | number): void };
}

interface BpmnInstance {
  get<T>(name: string): T;
  importXML(xml: string): Promise<unknown>;
  saveXML(options: { readonly format: boolean }): Promise<{ readonly xml?: string }>;
  getDefinitions(): ModdleDefinitions;
  destroy(): void;
}

interface BpmnConstructorOptions {
  readonly container: HTMLElement;
  readonly moddleExtensions: { readonly dt: typeof DEVTOOL_MODDLE };
  readonly additionalModules: readonly [{ readonly translate: readonly ['value', (template: string) => string] }];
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
}

export interface BpmnEditorOptions {
  readonly readOnly: boolean;
  readonly translate: (template: string) => string;
}

export interface BpmnEditorEvents {
  readonly changed: (graph: FlowGraph) => void;
  readonly selected: (id: string | null) => void;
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
  const [modelerModule, viewerModule] = await Promise.all([
    import('bpmn-js/lib/Modeler'),
    import('bpmn-js/lib/NavigatedViewer'),
  ]);
  return {
    Modeler: modelerModule.default as unknown as BpmnConstructor,
    Viewer: viewerModule.default as unknown as BpmnConstructor,
  };
}

const BPMN_TYPES: Readonly<Record<NewFlowNode['kind'], string>> = {
  task: 'bpmn:ServiceTask',
  userTask: 'bpmn:UserTask',
  gateway: 'bpmn:ExclusiveGateway',
  end: 'bpmn:EndEvent',
};

export class BpmnEditorAdapter {
  private readonly instance: BpmnInstance;
  private readonly markers = new Set<string>();
  private destroyed = false;

  constructor(
    lib: BpmnLib,
    host: HTMLElement,
    options: BpmnEditorOptions,
    private readonly events: BpmnEditorEvents,
  ) {
    const Constructor = options.readOnly ? lib.Viewer : lib.Modeler;
    this.instance = new Constructor({
      container: host,
      moddleExtensions: { dt: DEVTOOL_MODDLE },
      additionalModules: [{ translate: ['value', (template) => {
        const key = BPMN_LABEL_KEYS[template];
        return key ? options.translate(key) : template;
      }] }],
      bpmnRenderer: {
        defaultFillColor: 'var(--app-surface)',
        defaultStrokeColor: 'var(--app-text)',
        defaultLabelColor: 'var(--app-text)',
      },
    });
    const eventBus = this.service<{ on(name: string, listener: (event: BpmnEvent) => void): void }>('eventBus');
    eventBus.on('commandStack.changed', () => {
      this.applyMarkers();
      this.events.changed(toFlowGraph(this.instance.getDefinitions()));
    });
    eventBus.on('selection.changed', (event) => this.events.selected(event.newSelection?.[0]?.id ?? null));
  }

  async importXml(xml: string): Promise<FlowGraph> {
    await this.instance.importXML(xml);
    this.applyMarkers();
    this.fitCanvas();
    return toFlowGraph(this.instance.getDefinitions());
  }

  private fitCanvas(): void {
    try {
      this.service<{ zoom(value: 'fit-viewport', center: 'auto'): void }>('canvas')
        .zoom('fit-viewport', 'auto');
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
    if (!element) return;
    const type = BPMN_TYPES[node.kind];
    const updated = element.type === type
      ? element
      : this.service<{ replaceElement(element: BpmnElement, replacement: { readonly type: string }): BpmnElement }>('bpmnReplace')
        .replaceElement(element, { type });
    const properties: Record<string, string | number> = { name: node.name, 'dt:block': node.block };
    if (node.block === 'rounds') properties['dt:maxRounds'] = 5;
    this.service<{ updateProperties(element: BpmnElement, properties: Record<string, string | number>): void }>('modeling')
      .updateProperties(updated, properties);
  }

  updateNode(id: string, patch: FlowNodePatch): void {
    const element = this.element(id);
    if (!element) return;
    const properties: Record<string, string | number> = {};
    if (patch.name !== undefined) properties['name'] = patch.name;
    if (patch.modelRole !== undefined) properties['dt:modelRole'] = patch.modelRole;
    if (patch.retry !== undefined) properties['dt:retry'] = patch.retry;
    if (patch.maxRounds !== undefined) properties['dt:maxRounds'] = patch.maxRounds;
    this.service<{ updateProperties(element: BpmnElement, properties: Record<string, string | number>): void }>('modeling')
      .updateProperties(element, properties);
  }

  updateEdge(id: string, patch: FlowEdgePatch): void {
    const element = this.element(id);
    if (!element) return;
    const properties: Record<string, string> = {};
    if (patch.name !== undefined) properties['name'] = patch.name;
    if (patch.when !== undefined) properties['dt:when'] = patch.when;
    this.service<{ updateProperties(element: BpmnElement, properties: Record<string, string>): void }>('modeling')
      .updateProperties(element, properties);
  }

  reconnect(edgeId: string, targetId: string): boolean {
    const edge = this.element(edgeId);
    const target = this.element(targetId);
    if (!edge || !target || !hasBounds(target)) return false;
    const allowed = this.service<{ allowed(action: string, context: unknown): boolean | null }>('rules')
      .allowed('connection.reconnect', { connection: edge, source: edge.source, target });
    if (!allowed) return false;
    this.service<{ reconnectEnd(edge: BpmnElement, target: BpmnElement, point: { x: number; y: number }): void }>('modeling')
      .reconnectEnd(edge, target, { x: target.x + target.width / 2, y: target.y + target.height / 2 });
    return true;
  }

  startCreate(node: NewFlowNode, event: Event): void {
    const type = BPMN_TYPES[node.kind];
    const businessObject = this.service<{
      create(type: string, properties: { readonly name: string }): BpmnElement['businessObject'];
    }>('bpmnFactory').create(type, { name: node.name });
    businessObject.set('dt:block', node.block);
    if (node.block === 'rounds') businessObject.set('dt:maxRounds', 5);
    const shape = this.service<{ createShape(properties: { type: string; businessObject: BpmnElement['businessObject'] }): unknown }>(
      'elementFactory',
    ).createShape({ type, businessObject });
    this.service<{ start(event: Event, shape: unknown): void }>('create').start(event, shape);
  }

  select(id: string): void {
    const element = this.element(id);
    if (!element) return;
    this.service<{ select(element: BpmnElement): void }>('selection').select(element);
    const canvas = this.service<{
      viewbox(): { readonly x: number; readonly y: number; readonly width: number; readonly height: number };
      viewbox(box: { readonly x: number; readonly y: number; readonly width: number; readonly height: number }): void;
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
    if (element) this.service<{ removeElements(elements: readonly BpmnElement[]): void }>('modeling').removeElements([element]);
  }

  undo(): void {
    this.service<{ undo(): void }>('commandStack').undo();
  }

  zoom(action: 'in' | 'out' | 'fit'): void {
    if (action === 'fit') {
      this.service<{ zoom(value: 'fit-viewport'): void }>('canvas').zoom('fit-viewport');
      return;
    }
    this.service<{ stepZoom(direction: number): void }>('zoomScroll').stepZoom(action === 'in' ? 1 : -1);
  }

  setMarkers(ids: readonly string[]): void {
    const next = new Set(ids);
    for (const id of this.markers) {
      if (!next.has(id)) {
        try {
          if (this.element(id)) {
            this.service<{ removeMarker(id: string, marker: string): void }>('canvas')
              .removeMarker(id, 'app-bpmn-problem');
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
        this.service<{ addMarker(id: string, marker: string): void }>('canvas')
          .addMarker(id, 'app-bpmn-problem');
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
}

function hasBounds(element: BpmnElement): element is BpmnElement & {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
} {
  return [element.x, element.y, element.width, element.height]
    .every((value) => typeof value === 'number' && Number.isFinite(value));
}
