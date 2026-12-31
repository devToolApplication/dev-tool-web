import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { loadBpmnLib } from './bpmn-editor.adapter';
import type { BpmnEditorAdapter } from './bpmn-editor.adapter';
import type { BpmnPanelContext } from './bpmn-editor.models';
import { EMPTY_BPMN_PANEL } from './bpmn-editor.models';
import { AiTaskPropertiesProvider } from './properties/ai-task.provider';
import type { PropertiesElement, PropertiesGroup } from './properties/provider.types';

const LEGACY_XML = `<?xml version="1.0" encoding="UTF-8"?>
<bpmn:definitions xmlns:bpmn="http://www.omg.org/spec/BPMN/20100524/MODEL"
  xmlns:bpmndi="http://www.omg.org/spec/BPMN/20100524/DI"
  xmlns:dc="http://www.omg.org/spec/DD/20100524/DC"
  xmlns:dt="urn:devtool:flow" id="Definitions_1" targetNamespace="urn:test">
  <bpmn:process id="Process_1" isExecutable="false">
    <bpmn:serviceTask id="Task_1" dt:block="writer" dt:modelRole="fast" />
    <bpmn:serviceTask id="Task_2" implementation="legacy-function" />
    <bpmn:exclusiveGateway id="Gateway_1" />
    <bpmn:eventBasedGateway id="EventGateway_1" />
    <bpmn:exclusiveGateway id="Rounds_1" dt:block="rounds" dt:maxRounds="5" />
    <bpmn:endEvent id="End_1" dt:block="done" />
    <bpmn:sequenceFlow id="Flow_1" sourceRef="Gateway_1" targetRef="Task_2" dt:when="pass" />
  </bpmn:process>
  <bpmndi:BPMNDiagram id="Diagram_1">
    <bpmndi:BPMNPlane id="Plane_1" bpmnElement="Process_1">
      <bpmndi:BPMNShape id="Shape_Task_1" bpmnElement="Task_1">
        <dc:Bounds x="100" y="100" width="100" height="80" />
      </bpmndi:BPMNShape>
      <bpmndi:BPMNShape id="Shape_Task_2" bpmnElement="Task_2">
        <dc:Bounds x="260" y="100" width="100" height="80" />
      </bpmndi:BPMNShape>
      <bpmndi:BPMNShape id="Shape_Gateway_1" bpmnElement="Gateway_1">
        <dc:Bounds x="100" y="240" width="50" height="50" />
      </bpmndi:BPMNShape>
      <bpmndi:BPMNShape id="Shape_EventGateway_1" bpmnElement="EventGateway_1">
        <dc:Bounds x="360" y="240" width="50" height="50" />
      </bpmndi:BPMNShape>
      <bpmndi:BPMNShape id="Shape_Rounds_1" bpmnElement="Rounds_1">
        <dc:Bounds x="260" y="240" width="50" height="50" />
      </bpmndi:BPMNShape>
      <bpmndi:BPMNShape id="Shape_End_1" bpmnElement="End_1">
        <dc:Bounds x="400" y="240" width="36" height="36" />
      </bpmndi:BPMNShape>
      <bpmndi:BPMNEdge id="Edge_Flow_1" bpmnElement="Flow_1">
        <di:waypoint xmlns:di="http://www.omg.org/spec/DD/20100524/DI" x="150" y="265" />
        <di:waypoint xmlns:di="http://www.omg.org/spec/DD/20100524/DI" x="260" y="140" />
      </bpmndi:BPMNEdge>
    </bpmndi:BPMNPlane>
  </bpmndi:BPMNDiagram>
</bpmn:definitions>`;

describe('BPMN properties panel with real bpmn-js', () => {
  let adapter: BpmnEditorAdapter | undefined;

  beforeEach(() => {
    vi.stubGlobal('CSS', { escape: (value: string) => value });
    Object.defineProperty(window.SVGElement.prototype, 'getBBox', {
      configurable: true,
      value: () => ({ x: 0, y: 0, width: 100, height: 40 }),
    });
    vi.spyOn(window.SVGElement.prototype, 'getBoundingClientRect').mockReturnValue({
      x: 0,
      y: 0,
      width: 1000,
      height: 600,
      top: 0,
      right: 1000,
      bottom: 600,
      left: 0,
      toJSON: () => ({}),
    });
    Object.defineProperty(window.SVGElement.prototype, 'transform', {
      configurable: true,
      value: {
        baseVal: {
          clear: vi.fn(),
          appendItem: vi.fn((transform: unknown) => transform),
          createSVGTransformFromMatrix: (matrix: unknown) => ({ matrix }),
          consolidate: () => ({ matrix: { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 } }),
        },
      },
    });
    Object.defineProperty(window.SVGSVGElement.prototype, 'createSVGTransform', {
      configurable: true,
      value: () => ({
        matrix: { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 },
        setTranslate: vi.fn(),
        setRotate: vi.fn(),
        setScale: vi.fn(),
      }),
    });
    Object.defineProperty(window.SVGSVGElement.prototype, 'createSVGTransformFromMatrix', {
      configurable: true,
      value: (matrix: unknown) => ({ matrix }),
    });
    Object.defineProperty(window.SVGSVGElement.prototype, 'createSVGMatrix', {
      configurable: true,
      value: () => ({
        a: 1,
        b: 0,
        c: 0,
        d: 1,
        e: 0,
        f: 0,
        scale: vi.fn().mockReturnThis(),
        translate: vi.fn().mockReturnThis(),
      }),
    });
    vi.stubGlobal('SVGMatrix', class {});
  });

  afterEach(() => {
    adapter?.destroy();
    adapter = undefined;
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  async function createAdapter(panel: BpmnPanelContext = EMPTY_BPMN_PANEL) {
    const lib = await loadBpmnLib();
    const events = {
      changed: vi.fn(),
      selected: vi.fn(),
      promptRequested: vi.fn(),
      blockChosen: vi.fn(),
    };
    const propertiesHost = document.createElement('div');
    const host = document.createElement('div');
    adapter = new (await import('./bpmn-editor.adapter')).BpmnEditorAdapter(
      lib,
      host,
      { readOnly: false, propertiesHost, panel, translate: (text) => text },
      events,
    );
    return { adapter, events, propertiesHost, host };
  }

  it('declares provider and model attributes and preserves legacy modelRole on untouched XML export', async () => {
    const { adapter: realAdapter } = await createAdapter();
    await realAdapter.importXml(LEGACY_XML);
    const engine = realAdapter as unknown as { instance: { get<T>(name: string): T } };
    const element = engine.instance
      .get<{
        get(id: string): {
          businessObject: { $descriptor: { properties: readonly { name: string }[] } };
        };
      }>('elementRegistry')
      .get('Task_1');
    const descriptorProperties = element.businessObject.$descriptor.properties.map(
      (property) => property.name,
    );
    const xml = await realAdapter.exportXml();
    const graph = await realAdapter.importXml(LEGACY_XML);

    expect(descriptorProperties).toContain('provider');
    expect(descriptorProperties).toContain('model');
    expect(graph.nodes[0]).toMatchObject({ provider: null, model: null, modelRole: 'fast' });
    expect(xml).toContain('dt:modelRole="fast"');
    expect(xml).not.toContain('dt:model=');
  });

  it('moves and detaches the existing properties panel without recreating the modeler', async () => {
    const { adapter: realAdapter, propertiesHost } = await createAdapter();
    await realAdapter.importXml(LEGACY_XML);
    const nextHost = document.createElement('div');

    realAdapter.attachPropertiesPanel(nextHost);
    expect(nextHost.querySelector('.bio-properties-panel-container')).not.toBeNull();
    expect(propertiesHost.querySelector('.bio-properties-panel-container')).toBeNull();

    realAdapter.detachPropertiesPanel();
    expect(nextHost.querySelector('.bio-properties-panel-container')).toBeNull();
  });

  it('offers the wrapper AI, prompt, implementation, sequence-flow, end-event, and rounds groups', async () => {
    const {
      adapter: realAdapter,
      events,
      host,
    } = await createAdapter({
      ...EMPTY_BPMN_PANEL,
      blocks: {
        service: [
          {
            key: 'writer',
            service: 'text',
            name: 'Writer',
            usesAi: true,
            defaultModelRole: 'fast',
            needs: [{ key: 'source', label: 'Source' }],
            gives: [{ key: 'draft', label: 'Draft' }],
            prompts: [{ key: 'draft', name: 'Draft prompt' }],
          },
        ],
      },
      functions: ['translator', 'reviewer'],
      labels: {
        ...EMPTY_BPMN_PANEL.labels,
        bpmn: { General: 'General', Documentation: 'Documentation' },
        ai: 'AI',
        prompt: 'Prompt',
        block: 'Block',
        provider: 'Provider',
        model: 'Model',
        noModelsAvailable: 'No models offered for this provider.',
        claude: 'claude',
        codex: 'codex',
        agy: 'agy',
        retryDelays: 'Retry delays',
        needs: 'Needs',
        gives: 'Gives',
        needsGives: 'Inputs and outputs',
        editPrompt: 'Edit',
        rounds: 'Rounds',
        implementation: 'Implementation',
        when: 'When',
        condition: 'Condition',
        order: 'Order',
        default: 'Default',
        endBehavior: 'End behavior',
        done: 'Done',
        stop: 'Stop',
        aiTask: 'AI Task',
        errorBoundary: 'Error boundary',
      },
      modelsByBlock: new Map([
        [
          'writer',
          {
            models: [
              { provider: 'claude', model: 'sonnet' },
              { provider: 'codex', model: 'gpt-codex' },
              { provider: 'codex', model: 'codex-mini' },
            ],
            aliases: { fast: { provider: 'claude', model: 'sonnet' } },
          },
        ],
      ]),
    });
    await realAdapter.importXml(LEGACY_XML);
    const engine = realAdapter as unknown as {
      instance: { get<T>(name: string): T };
    };
    const element = engine.instance
      .get<{ get(id: string): PropertiesElement }>('elementRegistry')
      .get('Task_1');
    const propertyPanel = engine.instance.get<{
      _getProviders(): readonly {
        getGroups(
          element: PropertiesElement,
        ): (groups: readonly PropertiesGroup[]) => readonly PropertiesGroup[];
      }[];
    }>('propertiesPanel');
    const providers = propertyPanel._getProviders();
    const groupsFor = (id: string) => {
      const target = engine.instance
        .get<{ get(id: string): PropertiesElement }>('elementRegistry')
        .get(id);
      return providers.reduce<readonly PropertiesGroup[]>(
        (groups, provider) => provider.getGroups(target)(groups),
        [],
      );
    };
    const taskGroups = providers.reduce<readonly PropertiesGroup[]>(
      (groups, provider) => provider.getGroups(element)(groups),
      [],
    );
    expect(taskGroups.map((group) => group.id)).toEqual(['ai', 'prompt']);
    expect(groupsFor('Task_2').map((group) => group.id)).toEqual([
      'general',
      'documentation',
      'implementation',
    ]);
    expect(groupsFor('Task_2').every((group) => !/^(camunda|zeebe)/i.test(group.id))).toBe(true);
    expect(groupsFor('Flow_1').map((group) => group.id)).toContain('sequence-flow');
    expect(groupsFor('End_1').map((group) => group.id)).toContain('end-behavior');
    expect(groupsFor('Rounds_1').map((group) => group.id)).toContain('rounds');
    expect(taskGroups.find((group) => group.id === 'ai')?.entries.map((entry) => entry.id)).toEqual(
      ['ai-block', 'ai-provider', 'ai-model', 'ai-retry-delays', 'ai-needs-gives'],
    );
    expect(
      taskGroups.find((group) => group.id === 'prompt')?.entries.map((entry) => entry.id),
    ).toEqual(['ai-prompt-draft']);
    const aiProvider = providers.find(
      (provider) => provider instanceof AiTaskPropertiesProvider,
    ) as AiTaskPropertiesProvider;
    expect(aiProvider.providerOptions(element)).toEqual([
      { label: 'fast', value: 'role:fast' },
      { label: 'claude', value: 'claude' },
      { label: 'codex', value: 'codex' },
      { label: 'agy', value: 'agy' },
    ]);
    expect(aiProvider.selectedProvider(element)).toBe('role:fast');
    expect(aiProvider.modelOptions(element, 'codex')).toEqual([
      { label: 'gpt-codex', value: 'gpt-codex' },
      { label: 'codex-mini', value: 'codex-mini' },
    ]);
    expect(aiProvider.modelOptions(element, 'agy')).toEqual([]);
    const legacyExport = await realAdapter.exportXml();
    expect(legacyExport).toContain('dt:modelRole="fast"');
    expect(legacyExport).not.toContain('dt:provider=');
    expect(legacyExport).not.toContain('dt:model=');
    aiProvider.chooseProvider(element, 'agy');
    const unchangedXml = await realAdapter.exportXml();
    expect(unchangedXml).toContain('dt:modelRole="fast"');
    expect(unchangedXml).not.toContain('dt:provider=');
    expect(unchangedXml).not.toContain('dt:model=');
    aiProvider.chooseProvider(element, 'codex');
    const codexXml = await realAdapter.exportXml();
    expect(codexXml).toContain('dt:provider="codex"');
    expect(codexXml).toContain('dt:model="gpt-codex"');
    expect(codexXml).not.toContain('dt:modelRole=');
    const commandStack = engine.instance.get<{ undo(): void; redo(): void }>('commandStack');
    commandStack.undo();
    expect(await realAdapter.exportXml()).toContain('dt:modelRole="fast"');
    commandStack.redo();
    expect(await realAdapter.exportXml()).toContain('dt:model="gpt-codex"');
    aiProvider.chooseProvider(element, 'role:fast');
    const roleXml = await realAdapter.exportXml();
    expect(roleXml).toContain('dt:modelRole="fast"');
    expect(roleXml).not.toContain('dt:provider=');
    expect(roleXml).not.toContain('dt:model=');
    const serviceProvider = engine.instance.get<{
      functionOptions(element: PropertiesElement): readonly { value: string }[];
      setImplementation(element: PropertiesElement, value: string): void;
    }>('serviceTaskPropertiesProvider');
    const plainTask = engine.instance
      .get<{ get(id: string): PropertiesElement }>('elementRegistry')
      .get('Task_2');
    expect(serviceProvider.functionOptions(plainTask).map((option) => option.value)).toEqual([
      'translator',
      'reviewer',
      'legacy-function',
    ]);
    const endProvider = engine.instance.get<{
      setBehavior(element: PropertiesElement, value: string): void;
    }>('endEventPropertiesProvider');
    const endEvent = engine.instance
      .get<{ get(id: string): PropertiesElement }>('elementRegistry')
      .get('End_1');
    endProvider.setBehavior(endEvent, 'done');
    expect(await realAdapter.exportXml()).toContain('dt:block="done"');
    endProvider.setBehavior(endEvent, 'stop');
    aiProvider.requestPrompt(element, 'draft');
    expect(events.promptRequested).toHaveBeenCalledWith({ nodeId: 'Task_1', promptKey: 'draft' });
    aiProvider.chooseBlock(element, 'writer');
    expect(events.blockChosen).toHaveBeenCalledWith('writer');
    aiProvider.chooseModel(element, { provider: 'provider-x', model: 'model-y' });
    aiProvider.setRetryDelays(element, '1,5,15');
    engine.instance
      .get<{ setBehavior(element: PropertiesElement, value: string): void }>(
        'endEventPropertiesProvider',
      )
      .setBehavior(
        engine.instance.get<{ get(id: string): PropertiesElement }>('elementRegistry').get('End_1'),
        'stop',
      );
    const sequenceProvider = engine.instance.get<{
      setWhen(element: PropertiesElement, when: string): void;
      setCondition(element: PropertiesElement, condition: string): void;
      setOrder(element: PropertiesElement, order: number): void;
      setDefault(element: PropertiesElement, isDefault: boolean): void;
    }>('sequenceFlowPropertiesProvider');
    engine.instance
      .get<{ setImplementation(element: PropertiesElement, value: string): void }>(
        'serviceTaskPropertiesProvider',
      )
      .setImplementation(
        engine.instance
          .get<{ get(id: string): PropertiesElement }>('elementRegistry')
          .get('Task_2'),
        'translator',
      );
    aiProvider.setMaxRounds(
      engine.instance
        .get<{ get(id: string): PropertiesElement }>('elementRegistry')
        .get('Rounds_1'),
      7,
    );
    const sequence = engine.instance
      .get<{ get(id: string): PropertiesElement }>('elementRegistry')
      .get('Flow_1');
    sequenceProvider.setWhen(sequence, 'legacy');
    sequenceProvider.setOrder(sequence, 3);
    const whenXml = await realAdapter.exportXml();
    expect(whenXml).toContain('dt:when="legacy"');
    sequenceProvider.setCondition(sequence, 'result == true');
    const conditionXml = await realAdapter.exportXml();
    expect(conditionXml).not.toContain('dt:when="legacy"');
    expect(conditionXml).toContain('dt:condition="result == true"');
    sequenceProvider.setDefault(sequence, true);
    const editedXml = await realAdapter.exportXml();
    expect(editedXml).toContain('dt:provider="provider-x"');
    expect(editedXml).toContain('dt:model="model-y"');
    expect(editedXml).not.toContain('dt:modelRole=');
    expect(editedXml).toContain('dt:retryDelays="1,5,15"');
    expect(editedXml).not.toContain('dt:when="legacy"');
    expect(editedXml).not.toContain('dt:condition="result == true"');
    expect(editedXml).toContain('dt:order="3"');
    expect(editedXml).toContain('default="Flow_1"');
    expect(editedXml).toContain('dt:block="stop"');
    expect(editedXml).toContain('dt:maxRounds="7"');
    expect(editedXml).toContain('implementation="translator"');

    const palette = engine.instance
      .get<{ getEntries(): Readonly<Record<string, unknown>> }>('palette')
      .getEntries();
    expect(palette['create.task']).toBeDefined();
    expect(Object.keys(palette).filter((key) => key.startsWith('devtool.'))).toEqual([
      'devtool.ai-task',
    ]);
    const create = engine.instance.get<{
      start: (
        event: Event,
        shape: {
          readonly type: string;
          readonly businessObject: { readonly aiTask?: boolean };
        },
      ) => void;
    }>('create');
    const startCreate = vi.spyOn(create, 'start');
    const aiPaletteAction = palette['devtool.ai-task'] as {
      action: { click(event: Event): void };
    };
    aiPaletteAction.action.click(new Event('click'));
    expect(startCreate.mock.calls[0]?.[1]).toMatchObject({
      type: 'bpmn:ServiceTask',
      businessObject: { aiTask: true },
    });
    const contextPad = engine.instance.get<{
      getEntries(element: PropertiesElement): Readonly<Record<string, unknown>>;
    }>('contextPad');
    const taskContextEntries = contextPad.getEntries(
      engine.instance.get<{ get(id: string): PropertiesElement }>('elementRegistry').get('Task_2'),
    );
    expect(taskContextEntries).toHaveProperty('devtool.error-boundary-event');
    const boundaryAction = taskContextEntries['devtool.error-boundary-event'] as {
      action: { click(event: Event): void };
    };
    boundaryAction.action.click(new Event('click'));
    expect(startCreate.mock.calls[1]?.[1]).toMatchObject({
      type: 'bpmn:BoundaryEvent',
      businessObject: { eventDefinitions: [{ $type: 'bpmn:ErrorEventDefinition' }] },
    });
    expect(
      contextPad.getEntries(
        engine.instance
          .get<{ get(id: string): PropertiesElement }>('elementRegistry')
          .get('EventGateway_1'),
      ),
    ).toHaveProperty('append.signal-intermediate-event');
    const paletteElement = host.querySelector<HTMLElement>('.djs-palette');
    expect(paletteElement?.hidden).toBe(false);
    vi.spyOn(paletteElement!, 'getBoundingClientRect').mockReturnValue({
      x: 0,
      y: 0,
      width: 68,
      height: 200,
      top: 0,
      right: 68,
      bottom: 200,
      left: 0,
      toJSON: () => ({}),
    });
    realAdapter.zoom('fit');
    const fittedViewbox = engine.instance
      .get<{ viewbox(): { x: number; width: number } }>('canvas')
      .viewbox();
    const taskShape = engine.instance
      .get<{ get(id: string): { x: number } }>('elementRegistry')
      .get('Task_1');
    const visibleTaskX = (taskShape.x - fittedViewbox.x) * (1000 / fittedViewbox.width);
    expect(visibleTaskX).toBeGreaterThanOrEqual(84);
    realAdapter.startCreate(
      { kind: 'wait', block: 'wait', name: 'Wait' },
      new Event('pointerdown'),
    );
    expect(startCreate.mock.calls[2]?.[1]).toMatchObject({
      type: 'bpmn:IntermediateCatchEvent',
      businessObject: { eventDefinitions: [{ $type: 'bpmn:SignalEventDefinition' }] },
    });
  });

  it('keeps explicit provider/model values visible when no models are offered', async () => {
    const { adapter: realAdapter } = await createAdapter({
      ...EMPTY_BPMN_PANEL,
      blocks: {
        service: [
          {
            key: 'writer',
            service: 'text',
            name: 'Writer',
            usesAi: true,
            defaultModelRole: 'fast',
            needs: [],
            gives: [],
            prompts: [],
          },
        ],
      },
      modelsByBlock: new Map([['writer', { models: [], aliases: {} }]]),
    });
    const xml = LEGACY_XML.replace(
      'dt:modelRole="fast"',
      'dt:provider="saved-provider" dt:model="saved-model"',
    );
    const graph = await realAdapter.importXml(xml);
    const engine = realAdapter as unknown as { instance: { get<T>(name: string): T } };
    const element = engine.instance
      .get<{ get(id: string): PropertiesElement }>('elementRegistry')
      .get('Task_1');
    const provider = engine.instance.get<{
      providerOptions(element: PropertiesElement): readonly { value: string }[];
      selectedProvider(element: PropertiesElement): string;
      modelOptions(element: PropertiesElement, provider: string): readonly { value: string }[];
    }>('aiTaskPropertiesProvider');

    expect(graph.nodes[0]).toMatchObject({ provider: 'saved-provider', model: 'saved-model' });
    expect(provider.selectedProvider(element)).toBe('saved-provider');
    expect(provider.providerOptions(element).at(-1)).toEqual({
      label: 'saved-provider',
      value: 'saved-provider',
    });
    expect(provider.modelOptions(element, 'saved-provider')).toContainEqual({
      label: 'saved-model',
      value: 'saved-model',
    });
    expect(await realAdapter.exportXml()).toContain('dt:model="saved-model"');
  });
});
