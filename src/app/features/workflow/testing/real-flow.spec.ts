import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { DEVTOOL_MODDLE } from '../../../shared/ui/patterns/bpmn-editor/dt-moddle';
import { toFlowGraph } from '../../../shared/ui/patterns/bpmn-editor/bpmn-graph';
import type { FlowGraph } from '../../../shared/ui/patterns/bpmn-editor/bpmn-editor.models';
import { checkFlow } from '../models/flow-check';
import type { FlowRules } from '../models/flow-check';
import { DEMO_BLOCKS, DEMO_ROLES } from '../api/demo/demo-catalog';

interface ModdleElement {
  readonly $type: string;
  readonly id?: string;
  readonly name?: string;
  readonly errorCode?: string;
  readonly isExecutable?: boolean;
  readonly targetNamespace?: string;
  readonly block?: string;
  readonly modelRole?: string;
  readonly retry?: number;
  readonly maxRounds?: number;
  readonly retryDelays?: string;
  readonly maxWaitMinutes?: number;
  readonly cancelActivity?: boolean;
  readonly attachedToRef?: ModdleElement;
  readonly sourceRef?: ModdleElement;
  readonly targetRef?: ModdleElement;
  readonly signalRef?: ModdleElement;
  readonly errorRef?: ModdleElement;
  readonly eventDefinitions?: readonly ModdleElement[];
  readonly flowElements?: readonly ModdleElement[];
  readonly rootElements?: readonly ModdleElement[];
  readonly diagrams?: readonly ModdleElement[];
  readonly plane?: ModdleElement;
  readonly planeElements?: readonly ModdleElement[];
  readonly bpmnElement?: ModdleElement;
  readonly bounds?: { readonly x: number; readonly y: number; readonly width: number; readonly height: number };
  readonly waypoints?: readonly { readonly x: number; readonly y: number }[];
  set(name: string, value: unknown): void;
}

interface ModdleDefinitions extends ModdleElement {
  readonly rootElements?: readonly ModdleElement[];
}

interface BpmnModdleInstance {
  fromXML(xml: string): Promise<{ rootElement: unknown }>;
  toXML(definitions: unknown): Promise<{ xml: string }>;
}

type BpmnModdleConstructor = new (packages: { dt: typeof DEVTOOL_MODDLE }) => BpmnModdleInstance;

const realFlowXml = readFileSync(
  resolve(process.cwd(), 'src/app/features/workflow/testing/translation.chapter.bpmn'),
  'utf8',
);

const rules: FlowRules = {
  blocks: new Map(DEMO_BLOCKS.map((block) => [block.key, block])),
  roleKeys: new Set(DEMO_ROLES.map((role) => role.key)),
  startGives: ['source'],
  endNeeds: ['translation'],
};

async function moddle(): Promise<BpmnModdleInstance> {
  const module = await import('bpmn-moddle' as string) as unknown as { BpmnModdle: BpmnModdleConstructor };
  return new module.BpmnModdle({ dt: DEVTOOL_MODDLE });
}

async function parse(xml: string): Promise<ModdleDefinitions> {
  const instance = await moddle();
  const { rootElement } = await instance.fromXML(xml);
  return rootElement as ModdleDefinitions;
}

function meaning(definitions: ModdleDefinitions): unknown {
  const process = definitions.rootElements?.find((root) => root.$type === 'bpmn:Process');
  const flowElements = process?.flowElements ?? [];
  return {
    namespace: definitions.targetNamespace,
    rootElements: (definitions.rootElements ?? []).map((root) => ({
      type: root.$type,
      id: root.id,
      name: root.name,
      errorCode: root.errorCode,
    })),
    process: {
      id: process?.id,
      isExecutable: process?.isExecutable,
      flowElements: flowElements.map((element) => ({
        type: element.$type,
        id: element.id,
        name: element.name,
        block: element.block,
        modelRole: element.modelRole,
        retry: element.retry,
        maxRounds: element.maxRounds,
        retryDelays: element.retryDelays,
        maxWaitMinutes: element.maxWaitMinutes,
        cancelActivity: element.cancelActivity,
        attachedToRef: element.attachedToRef?.id,
        sourceRef: element.sourceRef?.id,
        targetRef: element.targetRef?.id,
        eventDefinitions: (element.eventDefinitions ?? []).map((definition) => ({
          type: definition.$type,
          signalRef: definition.signalRef?.id,
          errorRef: definition.errorRef?.id,
        })),
      })),
    },
    diagrams: (definitions.diagrams ?? []).map((diagram) => ({
      id: diagram.id,
      plane: diagram.plane?.bpmnElement?.id,
      elements: (diagram.plane?.planeElements ?? []).map((element) => ({
        type: element.$type,
        id: element.id,
        bpmnElement: element.bpmnElement?.id,
        bounds: element.bounds,
        waypoints: element.waypoints,
      })),
    })),
  };
}

describe('backend workflow BPMN', () => {
  it('round-trips the backend flow without losing modeled BPMN meaning', async () => {
    const bpmn = await moddle();
    const original = await parse(realFlowXml);
    const originalProcess = original.rootElements?.find((root) => root.$type === 'bpmn:Process');
    originalProcess?.flowElements?.find((element) => element.id === 'summary')?.set('name', 'Edited summary');
    const expectedMeaning = meaning(original);
    const { xml } = await bpmn.toXML(original);
    const roundTripped = await parse(xml);
    const roundTripProcess = roundTripped.rootElements?.find((root) => root.$type === 'bpmn:Process');
    const elements = roundTripProcess?.flowElements ?? [];

    expect(meaning(roundTripped)).toEqual(expectedMeaning);
    expect(elements.find((element) => element.id === 'wait')).toMatchObject({
      block: 'wait',
      maxWaitMinutes: 11520,
      eventDefinitions: [{ $type: 'bpmn:SignalEventDefinition', signalRef: { id: 'modelAvailable' } }],
    });
    expect(elements.find((element) => element.id === 'waitTranslate')).toMatchObject({
      attachedToRef: { id: 'translate' },
      eventDefinitions: [{ $type: 'bpmn:ErrorEventDefinition', errorRef: { id: 'accountUnavailable' } }],
    });
  });

  it('understands the wait events and reports no problems for the real flow', async () => {
    const definitions = await parse(realFlowXml);
    const graph = toFlowGraph(definitions as Parameters<typeof toFlowGraph>[0]);

    expect(graph.nodes.find((node) => node.id === 'wait')).toMatchObject({ kind: 'wait', maxWaitMinutes: 11520 });
    expect(graph.nodes.find((node) => node.id === 'waitTranslate')).toMatchObject({
      kind: 'waitBoundary',
      attachedToRef: 'translate',
    });
    expect(checkFlow(graph as FlowGraph, rules)).toEqual([]);
  });
});
