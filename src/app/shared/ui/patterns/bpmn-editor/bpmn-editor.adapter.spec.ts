import { beforeEach, describe, expect, it, vi } from 'vitest';
import { BpmnEditorAdapter } from './bpmn-editor.adapter';
import type { BpmnLib } from './bpmn-editor.adapter';
import type { ModdleDefinitions } from './bpmn-graph';
import type { NewFlowNode } from './bpmn-editor.models';

interface TestElement {
  readonly id: string;
  readonly type: string;
  readonly x?: number;
  readonly y?: number;
  readonly width?: number;
  readonly height?: number;
  readonly waypoints?: readonly { readonly x: number; readonly y: number }[];
  readonly businessObject: {
    readonly $parent?: ModdleDefinitions;
    readonly attachedToRef?: { readonly id: string };
  };
  readonly source?: TestElement;
  readonly target?: TestElement;
}

interface TestBpmnEvent {
  readonly newSelection?: readonly TestElement[];
  readonly context?: { readonly target?: Pick<TestElement, 'waypoints'> };
  x?: number;
  y?: number;
}

function createInstance(
  definitions: ModdleDefinitions = {
    $type: 'bpmn:Definitions',
    rootElements: [],
  },
) {
  const listeners = new Map<string, (event: TestBpmnEvent) => void>();
  const elements = new Map<string, TestElement>();
  const markers = new Map<string, Set<string>>();
  const dispatch = (name: string, event: TestBpmnEvent = {}) => {
    if (name === 'commandStack.changed') markers.clear();
    listeners.get(name)?.(event);
  };
  const eventBus = {
    on: vi.fn(
      (
        name: string,
        priorityOrListener: number | ((event: TestBpmnEvent) => void),
        listener?: (event: TestBpmnEvent) => void,
      ) => {
        const callback = typeof priorityOrListener === 'number' ? listener : priorityOrListener;
        if (callback) listeners.set(name, callback);
      },
    ),
    fire: vi.fn((name: string) => dispatch(name)),
  };
  const selection = { select: vi.fn() };
  const elementRegistry = {
    get: vi.fn((id: string) => elements.get(id)),
    getAll: vi.fn(() => [...elements.values()]),
  };
  const modeling = {
    updateProperties: vi.fn(),
    reconnectEnd: vi.fn(),
    removeElements: vi.fn(),
    createShape: vi.fn(),
  };
  const bpmnReplace = {
    replaceElement: vi.fn((element: TestElement, replacement: { readonly type: string }) => {
      const updated = { ...element, type: replacement.type };
      elements.set(element.id, updated);
      markers.delete(element.id);
      dispatch('commandStack.changed');
      return updated;
    }),
  };
  const rules = { allowed: vi.fn(() => false) };
  const commandStack = {
    undo: vi.fn(() => {
      markers.clear();
      dispatch('commandStack.changed');
    }),
  };
  const zoomScroll = { stepZoom: vi.fn() };
  let nextOverlayId = 0;
  const overlays = {
    add: vi.fn((_element: string, _type: string, _overlay: { html: HTMLElement }) => `overlay-${++nextOverlayId}`),
    remove: vi.fn(),
  };
  const canvas = {
    addMarker: vi.fn((id: string, marker: string) => {
      if (!elements.has(id)) throw new Error(`Unknown element: ${id}`);
      const current = markers.get(id) ?? new Set<string>();
      current.add(marker);
      markers.set(id, current);
    }),
    removeMarker: vi.fn((id: string, marker: string) => {
      if (!elements.has(id)) throw new Error(`Unknown element: ${id}`);
      markers.get(id)?.delete(marker);
    }),
    zoom: vi.fn(),
    scroll: vi.fn(),
    scrollToElement: vi.fn(),
    viewbox: vi.fn(
      (
        box?:
          | false
          | {
              readonly x: number;
              readonly y: number;
              readonly width: number;
              readonly height: number;
            },
      ) =>
        box && typeof box === 'object'
          ? box
          : {
              x: 0,
              y: 0,
              width: 500,
              height: 300,
              inner: { x: 100, y: 50, width: 1200, height: 800 },
              outer: { width: 1000, height: 600 },
            },
    ),
    getRootElement: vi.fn(() => ({
      id: 'root',
      type: 'bpmn:Process',
      businessObject: { set: vi.fn() },
    })),
  };
  const create = { start: vi.fn() };
  const bpmnFactory = { create: vi.fn(() => ({ set: vi.fn() })) };
  const elementFactory = { createShape: vi.fn((shape: unknown) => shape) };
  const services = {
    eventBus,
    selection,
    elementRegistry,
    modeling,
    bpmnReplace,
    rules,
    commandStack,
    zoomScroll,
    overlays,
    canvas,
    create,
    bpmnFactory,
    elementFactory,
  };
  const instance = {
    get: vi.fn((name: keyof typeof services) => services[name]),
    importXML: vi.fn(async () => {
      markers.clear();
      return { warnings: [] };
    }),
    saveXML: vi.fn(async () => ({ xml: '<definitions />' })),
    getDefinitions: vi.fn(() => definitions),
    destroy: vi.fn(),
  };
  return { instance, listeners, dispatch, elements, markers, services };
}

function createLib(instance: ReturnType<typeof createInstance>['instance']) {
  const Modeler = vi.fn(function Modeler() {
    return instance;
  });
  const Viewer = vi.fn(function Viewer() {
    return instance;
  });
  return { lib: { Modeler, Viewer } as unknown as BpmnLib, Modeler, Viewer };
}

function createAdapter(lib: BpmnLib) {
  const events = { changed: vi.fn(), selected: vi.fn() };
  const host = document.createElement('div');
  const palette = document.createElement('div');
  palette.className = 'djs-palette';
  vi.spyOn(palette, 'getBoundingClientRect').mockReturnValue({
    x: 20,
    y: 20,
    width: 48,
    height: 200,
    top: 20,
    right: 68,
    bottom: 220,
    left: 20,
    toJSON: () => ({}),
  });
  host.append(palette);
  const adapter = new BpmnEditorAdapter(
    lib,
    host,
    {
      readOnly: false,
      translate: (template: string) => template,
    },
    events,
  );
  return { adapter, events, host, palette };
}

describe('BpmnEditorAdapter', () => {
  beforeEach(() => vi.clearAllMocks());

  it('uses Viewer in read-only mode and Modeler otherwise', () => {
    const viewerInstance = createInstance().instance;
    const viewerLib = createLib(viewerInstance);
    new BpmnEditorAdapter(
      viewerLib.lib,
      document.createElement('div'),
      {
        readOnly: true,
        translate: (template: string) => template,
      },
      { changed: vi.fn(), selected: vi.fn() },
    );
    expect(viewerLib.Viewer).toHaveBeenCalledOnce();
    expect(viewerLib.Modeler).not.toHaveBeenCalled();

    const modelerLib = createLib(createInstance().instance);
    new BpmnEditorAdapter(
      modelerLib.lib,
      document.createElement('div'),
      {
        readOnly: false,
        translate: (template: string) => template,
      },
      { changed: vi.fn(), selected: vi.fn() },
    );
    expect(modelerLib.Modeler).toHaveBeenCalledOnce();
    expect(modelerLib.Viewer).not.toHaveBeenCalled();
  });

  it('writes expression metadata to the edge and its gateway default reference', () => {
    const { instance, elements, services } = createInstance();
    const { lib } = createLib(instance);
    const { adapter } = createAdapter(lib);
    const gateway = {
      id: 'branch',
      type: 'bpmn:ExclusiveGateway',
      businessObject: { set: vi.fn(), default: undefined },
    } as unknown as TestElement;
    const edge = {
      id: 'pass',
      type: 'bpmn:SequenceFlow',
      source: gateway,
      businessObject: { set: vi.fn() },
    } as unknown as TestElement;
    elements.set(gateway.id, gateway);
    elements.set(edge.id, edge);

    adapter.updateEdge(edge.id, {
      condition: 'result == "pass"',
      order: 2,
      isDefault: true,
    });

    expect(services.modeling.updateProperties).toHaveBeenNthCalledWith(1, edge, {
      'dt:condition': 'result == "pass"',
      'dt:order': 2,
      'dt:when': null,
    });
    expect(services.modeling.updateProperties).toHaveBeenNthCalledWith(2, gateway, {
      default: edge.businessObject,
    });
  });

  it('emits a FlowGraph when commandStack.changed fires', () => {
    const definitions: ModdleDefinitions = {
      $type: 'bpmn:Definitions',
      rootElements: [
        {
          $type: 'bpmn:Process',
          flowElements: [{ $type: 'bpmn:Task', id: 'task-1', name: 'Việc' }],
        },
      ],
    };
    const { instance, listeners } = createInstance(definitions);
    const { lib } = createLib(instance);
    const { events } = createAdapter(lib);
    listeners.get('commandStack.changed')?.({});
    expect(events.changed).toHaveBeenCalledWith({
      nodes: [
        {
          id: 'task-1',
          kind: 'task',
          name: 'Việc',
          block: null,
          provider: null,
          model: null,
          modelRole: null,
          retry: null,
          maxRounds: null,
          retryDelays: null,
          maxWaitMinutes: null,
          attachedToRef: null,
        },
      ],
      edges: [],
    });
  });

  it('replaces bpmn:Task with bpmn:ServiceTask and writes dt:block for rounds', () => {
    const task: TestElement = {
      id: 'task-1',
      type: 'bpmn:Task',
      x: 0,
      y: 0,
      width: 100,
      height: 80,
      businessObject: {},
    };
    const { instance, elements, services } = createInstance();
    elements.set(task.id, task);
    const { lib } = createLib(instance);
    const { adapter } = createAdapter(lib);
    const node: NewFlowNode = { kind: 'task', block: 'rounds', name: 'Còn lượt sửa?' };
    adapter.setBlock(task.id, node);
    expect(services.bpmnReplace.replaceElement).toHaveBeenCalledWith(task, {
      type: 'bpmn:ServiceTask',
    });
    expect(services.modeling.updateProperties).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'bpmn:ServiceTask' }),
      { name: 'Còn lượt sửa?', 'dt:block': 'rounds', 'dt:maxRounds': 5 },
    );
  });

  it('sets dt:maxRounds to 5 when startCreate receives rounds', () => {
    const { instance, services } = createInstance();
    const { lib } = createLib(instance);
    const { adapter } = createAdapter(lib);
    const node: NewFlowNode = { kind: 'task', block: 'rounds', name: 'Còn lượt sửa?' };
    adapter.startCreate(node, new Event('pointerdown'));
    expect(services.bpmnFactory.create).toHaveBeenCalledWith('bpmn:ServiceTask', {
      name: 'Còn lượt sửa?',
    });
    const businessObject = services.bpmnFactory.create.mock.results[0]?.value as {
      set: ReturnType<typeof vi.fn>;
    };
    expect(businessObject.set).toHaveBeenCalledWith('dt:maxRounds', 5);
  });

  it('writes provider and model attributes through updateNode', () => {
    const task: TestElement = {
      id: 'ai-task',
      type: 'bpmn:ServiceTask',
      businessObject: {},
    };
    const { instance, elements, services } = createInstance();
    elements.set(task.id, task);
    const { lib } = createLib(instance);
    const { adapter } = createAdapter(lib);

    adapter.updateNode(task.id, { provider: 'provider-x', model: 'model-y' });

    expect(services.modeling.updateProperties).toHaveBeenCalledWith(task, {
      'dt:provider': 'provider-x',
      'dt:model': 'model-y',
    });
  });

  it.each(['bpmn:IntermediateCatchEvent', 'bpmn:BoundaryEvent'])(
    'does not replace or remove protected %s elements',
    (type) => {
      const protectedElement: TestElement = {
        id: 'protected',
        type,
        businessObject: {},
      };
      const { instance, elements, services } = createInstance();
      elements.set(protectedElement.id, protectedElement);
      const { lib } = createLib(instance);
      const { adapter } = createAdapter(lib);

      adapter.setBlock(protectedElement.id, {
        kind: 'task',
        block: 'translate',
        name: 'Dịch chương',
      });
      adapter.remove(protectedElement.id);

      expect(services.bpmnReplace.replaceElement).not.toHaveBeenCalled();
      expect(services.modeling.updateProperties).not.toHaveBeenCalled();
      expect(services.modeling.removeElements).not.toHaveBeenCalled();
    },
  );

  it('does not create another wait node when the diagram already has one', () => {
    const definitions: ModdleDefinitions = {
      $type: 'bpmn:Definitions',
      rootElements: [
        {
          $type: 'bpmn:Process',
          flowElements: [
            {
              $type: 'bpmn:IntermediateCatchEvent',
              id: 'existingWait',
              block: 'wait',
              eventDefinitions: [{ $type: 'bpmn:SignalEventDefinition' }],
            },
          ],
        },
      ],
    };
    const { instance, services } = createInstance(definitions);
    const { lib } = createLib(instance);
    const { adapter } = createAdapter(lib);

    adapter.startCreate(
      { kind: 'wait', block: 'wait', name: 'Chờ model' },
      new Event('pointerdown'),
    );

    expect(services.create.start).not.toHaveBeenCalled();
    expect(services.modeling.createShape).not.toHaveBeenCalled();
  });

  it('moves a palette drop to the middle of the longest target wire segment', () => {
    const { instance, services } = createInstance();
    const { lib } = createLib(instance);
    createAdapter(lib);
    const createEndHandler = services.eventBus.on.mock.calls.find(
      (call) => call[0] === 'create.end',
    )?.[2];
    const event: TestBpmnEvent = {
      context: {
        target: {
          waypoints: [
            { x: 0, y: 0 },
            { x: 60, y: 0 },
            { x: 60, y: 80 },
            { x: 120, y: 80 },
          ],
        },
      },
      x: 12,
      y: 14,
    };

    expect(services.eventBus.on).toHaveBeenCalledWith('create.end', 1500, expect.any(Function));
    createEndHandler?.(event);

    expect(event).toMatchObject({ x: 60, y: 40 });
  });

  it('creates a block below the canvas content on keyboard activation, refits, and selects it', () => {
    const { instance, services } = createInstance();
    const { lib } = createLib(instance);
    const { adapter } = createAdapter(lib);
    const event = new MouseEvent('click', { detail: 0 });
    const created: TestElement = {
      id: 'created-1',
      type: 'bpmn:EndEvent',
      x: 700,
      y: 930,
      width: 36,
      height: 36,
      businessObject: {},
    };
    services.modeling.createShape.mockReturnValueOnce(created);

    adapter.startCreate({ kind: 'end', block: 'done', name: 'Xong' }, event);

    expect(services.modeling.createShape).toHaveBeenCalledWith(
      expect.anything(),
      { x: 700, y: 930 },
      expect.objectContaining({ id: 'root' }),
    );
    expect(services.canvas.viewbox).toHaveBeenCalledWith(false);
    expect(services.selection.select).toHaveBeenCalledWith(created);
    expect(services.create.start).not.toHaveBeenCalled();
  });

  it('rejects reconnect when rules.allowed is false without reconnectEnd', () => {
    const edge: TestElement = {
      id: 'flow-1',
      type: 'bpmn:SequenceFlow',
      x: 0,
      y: 0,
      width: 0,
      height: 0,
      businessObject: {},
    };
    const target: TestElement = {
      id: 'target-1',
      type: 'bpmn:Task',
      x: 0,
      y: 0,
      width: 80,
      height: 60,
      businessObject: {},
    };
    const { instance, elements, services } = createInstance();
    elements.set(edge.id, edge);
    elements.set(target.id, target);
    const { lib } = createLib(instance);
    const { adapter } = createAdapter(lib);
    expect(adapter.reconnect(edge.id, target.id)).toBe(false);
    expect(services.modeling.reconnectEnd).not.toHaveBeenCalled();
  });

  it('selects and centers the requested BPMN element in the canvas', () => {
    const task: TestElement = {
      id: 'task-1',
      type: 'bpmn:Task',
      x: 300,
      y: 240,
      width: 100,
      height: 80,
      businessObject: {},
    };
    const { instance, elements, services } = createInstance();
    elements.set(task.id, task);
    const { lib } = createLib(instance);
    const { adapter } = createAdapter(lib);
    adapter.select(task.id);
    expect(services.selection.select).toHaveBeenCalledWith(task);
    expect(services.canvas.viewbox).toHaveBeenCalledWith({
      x: 100,
      y: 130,
      width: 500,
      height: 300,
    });
  });

  it('selects a connection without centering it when it has no shape bounds', () => {
    const connection: TestElement = {
      id: 'f2',
      type: 'bpmn:SequenceFlow',
      businessObject: {},
    };
    const { instance, elements, services } = createInstance();
    elements.set(connection.id, connection);
    const { lib } = createLib(instance);
    const { adapter } = createAdapter(lib);
    adapter.select(connection.id);
    expect(services.selection.select).toHaveBeenCalledWith(connection);
    expect(services.canvas.viewbox).not.toHaveBeenCalled();
  });

  it('removes boundary events attached to a deleted task', () => {
    const task: TestElement = {
      id: 'translate',
      type: 'bpmn:ServiceTask',
      businessObject: {},
    };
    const boundary: TestElement = {
      id: 'waitTranslate',
      type: 'bpmn:BoundaryEvent',
      businessObject: { attachedToRef: { id: 'translate' } },
    };
    const otherBoundary: TestElement = {
      id: 'waitQa',
      type: 'bpmn:BoundaryEvent',
      businessObject: { attachedToRef: { id: 'qa' } },
    };
    const { instance, elements, services } = createInstance();
    elements.set(task.id, task);
    elements.set(boundary.id, boundary);
    elements.set(otherBoundary.id, otherBoundary);
    const { lib } = createLib(instance);
    const { adapter } = createAdapter(lib);

    adapter.remove(task.id);

    expect(services.modeling.removeElements).toHaveBeenCalledWith([task, boundary]);
  });

  it('re-applies desired markers after import, replace, and undo', async () => {
    const task: TestElement = {
      id: 'task-1',
      type: 'bpmn:Task',
      x: 0,
      y: 0,
      width: 100,
      height: 80,
      businessObject: {},
    };
    const { instance, elements, markers, services } = createInstance();
    elements.set(task.id, task);
    const { lib } = createLib(instance);
    const { adapter } = createAdapter(lib);
    adapter.setMarkers([task.id]);

    await adapter.importXml('<definitions />');
    expect(markers.get(task.id)?.has('app-bpmn-problem')).toBe(true);

    adapter.setBlock(task.id, { kind: 'task', block: 'translate', name: 'Translate' });
    expect(markers.get(task.id)?.has('app-bpmn-problem')).toBe(true);

    adapter.undo();
    expect(markers.get(task.id)?.has('app-bpmn-problem')).toBe(true);
    expect(services.canvas.addMarker).toHaveBeenCalledTimes(4);
  });

  it('ignores a desired marker id removed from the element registry', () => {
    const plain: TestElement = {
      id: 'plain',
      type: 'bpmn:Task',
      x: 0,
      y: 0,
      width: 100,
      height: 80,
      businessObject: {},
    };
    const translate: TestElement = {
      id: 'translate',
      type: 'bpmn:Task',
      x: 120,
      y: 0,
      width: 100,
      height: 80,
      businessObject: {},
    };
    const { instance, elements, services } = createInstance();
    elements.set(plain.id, plain);
    elements.set(translate.id, translate);
    const { lib } = createLib(instance);
    const { adapter } = createAdapter(lib);
    adapter.setMarkers(['plain', 'translate']);
    elements.delete('plain');

    expect(() => adapter.setMarkers(['translate'])).not.toThrow();
    expect(services.canvas.removeMarker).not.toHaveBeenCalledWith('plain', 'app-bpmn-problem');
  });

  it('applies execution marker classes and text-only repeat overlays', () => {
    const task: TestElement = {
      id: 'task-1',
      type: 'bpmn:Task',
      x: 0,
      y: 0,
      width: 100,
      height: 80,
      businessObject: {},
    };
    const { instance, elements, markers, services } = createInstance();
    elements.set(task.id, task);
    const { adapter } = createAdapter(createLib(instance).lib);

    adapter.setElementMarkers([{ id: task.id, marker: 'app-bpmn-run-done' }]);
    adapter.setOverlays([{ id: task.id, label: '<safe-text>' }]);

    expect(markers.get(task.id)?.has('app-bpmn-run-done')).toBe(true);
    const overlayElement = services.overlays.add.mock.calls[0]?.[2].html;
    expect(overlayElement?.textContent).toBe('<safe-text>');
    adapter.setElementMarkers([{ id: task.id, marker: 'app-bpmn-run-failed' }]);
    expect(services.canvas.removeMarker).toHaveBeenCalledWith(task.id, 'app-bpmn-run-done');
    expect(markers.get(task.id)?.has('app-bpmn-run-failed')).toBe(true);
    adapter.setOverlays([]);
    expect(services.overlays.remove).toHaveBeenCalledWith('overlay-1');
  });

  it('fits the viewport after import and ignores a fit failure', async () => {
    const { instance, services } = createInstance();
    const { lib } = createLib(instance);
    const { adapter } = createAdapter(lib);
    services.canvas.viewbox.mockImplementation(() => {
      throw new Error('Host has zero size');
    });

    await expect(adapter.importXml('<definitions />')).resolves.toEqual({ nodes: [], edges: [] });
    expect(services.canvas.viewbox).toHaveBeenCalled();
    expect(services.canvas.zoom).not.toHaveBeenCalled();
    expect(services.canvas.scroll).not.toHaveBeenCalled();
  });

  it('keeps the native palette visible and fits content with 16px side/top and 64px bottom margins', async () => {
    const { instance, services } = createInstance();
    const { lib } = createLib(instance);
    const { adapter, host, palette } = createAdapter(lib);
    vi.spyOn(host, 'getBoundingClientRect').mockReturnValue({
      x: 20,
      y: 0,
      width: 1000,
      height: 600,
      top: 0,
      right: 1020,
      bottom: 600,
      left: 20,
      toJSON: () => ({}),
    });
    vi.spyOn(palette, 'getBoundingClientRect').mockReturnValue({
      x: 20,
      y: 20,
      width: 68,
      height: 200,
      top: 20,
      right: 88,
      bottom: 220,
      left: 20,
      toJSON: () => ({}),
    });

    await adapter.importXml('<definitions />');
    adapter.zoom('fit');
    const fittedBoxes = services.canvas.viewbox.mock.calls
      .map(([box]) => box)
      .filter(
        (
          box,
        ): box is {
          readonly x: number;
          readonly y: number;
          readonly width: number;
          readonly height: number;
        } => typeof box === 'object' && box !== null,
      );

    expect(fittedBoxes).toHaveLength(2);
    expect(palette.hidden).toBe(false);
    for (const fitted of fittedBoxes) {
      const scale = 1000 / fitted.width;
      const screenRect = {
        left: (100 - fitted.x) * scale,
        right: (1300 - fitted.x) * scale,
        top: (50 - fitted.y) * scale,
        bottom: (850 - fitted.y) * scale,
      };

      expect(scale).toBeLessThanOrEqual(1);
      expect(screenRect.left).toBeGreaterThanOrEqual(84);
      expect(screenRect.right).toBeLessThanOrEqual(984);
      expect(screenRect.top).toBeGreaterThanOrEqual(16);
      expect(screenRect.bottom).toBeLessThanOrEqual(536);
    }
    expect(services.canvas.zoom).not.toHaveBeenCalled();
    expect(services.canvas.scroll).not.toHaveBeenCalled();
  });

  it('left-aligns content when the editor host is wider than its visible scroll container', async () => {
    const { instance, services } = createInstance();
    const { lib } = createLib(instance);
    const { adapter, host, palette } = createAdapter(lib);
    palette.remove();
    const scrollContainer = document.createElement('div');
    // Giống trang thật: giữa khung cuộn và host còn thẻ app-bpmn-editor rộng bằng host.
    const editorElement = document.createElement('app-bpmn-editor');
    editorElement.append(host);
    scrollContainer.append(editorElement);
    vi.spyOn(editorElement, 'getBoundingClientRect').mockReturnValue({
      x: 20,
      y: 0,
      width: 1000,
      height: 600,
      top: 0,
      right: 1020,
      bottom: 600,
      left: 20,
      toJSON: () => ({}),
    });
    vi.spyOn(scrollContainer, 'getBoundingClientRect').mockReturnValue({
      x: 20,
      y: 0,
      width: 340,
      height: 448,
      top: 0,
      right: 360,
      bottom: 448,
      left: 20,
      toJSON: () => ({}),
    });
    vi.spyOn(host, 'getBoundingClientRect').mockReturnValue({
      x: 20,
      y: 0,
      width: 1000,
      height: 600,
      top: 0,
      right: 1020,
      bottom: 600,
      left: 20,
      toJSON: () => ({}),
    });

    await adapter.importXml('<definitions />');
    const fitted = services.canvas.viewbox.mock.calls
      .map(([box]) => box)
      .find(
        (
          box,
        ): box is {
          readonly x: number;
          readonly y: number;
          readonly width: number;
          readonly height: number;
        } => typeof box === 'object' && box !== null,
      );

    expect(fitted).toBeDefined();
    if (!fitted) return;
    const scale = 1000 / fitted.width;
    expect((100 - fitted.x) * scale).toBeCloseTo(16);
  });

  it('refreshLabels fires i18n.changed', () => {
    const { instance, services } = createInstance();
    const { lib } = createLib(instance);
    const { adapter } = createAdapter(lib);
    adapter.refreshLabels();
    expect(services.eventBus.fire).toHaveBeenCalledWith('i18n.changed');
  });

  it('destroy calls the selected bpmn-js instance destroy', () => {
    const { instance } = createInstance();
    const { lib } = createLib(instance);
    const { adapter } = createAdapter(lib);
    adapter.destroy();
    expect(instance.destroy).toHaveBeenCalledOnce();
  });
});
