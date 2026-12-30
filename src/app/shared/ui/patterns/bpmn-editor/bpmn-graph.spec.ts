import { describe, expect, it } from 'vitest';
import { DEVTOOL_MODDLE } from './dt-moddle';
import { toFlowGraph } from './bpmn-graph';

interface BpmnModdleInstance {
  fromXML(xml: string): Promise<{ rootElement: unknown }>;
  toXML(definitions: unknown): Promise<{ xml: string }>;
}

type BpmnModdleConstructor = new (packages: { dt: typeof DEVTOOL_MODDLE }) => BpmnModdleInstance;

async function parseDefinitions(xml: string) {
  const moddleModule = (await import('bpmn-moddle' as string)) as unknown as {
    BpmnModdle: BpmnModdleConstructor;
  };
  const moddle = new moddleModule.BpmnModdle({ dt: DEVTOOL_MODDLE });
  const { rootElement } = await moddle.fromXML(xml);
  return {
    moddle,
    rootElement,
    graph: toFlowGraph(rootElement as Parameters<typeof toFlowGraph>[0]),
  };
}

async function readGraph(xml: string) {
  return (await parseDefinitions(xml)).graph;
}

const definitions = (body: string) => `
  <bpmn:definitions xmlns:bpmn="http://www.omg.org/spec/BPMN/20100524/MODEL"
    xmlns:dt="urn:devtool:flow" id="definitions">
    ${body}
  </bpmn:definitions>`;

describe('toFlowGraph', () => {
  it('reads block, provider, model, modelRole, retry, maxRounds, and when from BPMN XML', async () => {
    const graph = await readGraph(
      definitions(`
      <bpmn:process id="process">
        <bpmn:startEvent id="start" />
        <bpmn:serviceTask id="task" name="Translate" dt:block="translate" dt:provider="provider-x" dt:model="model-y" dt:modelRole="writer" dt:retry="3" dt:maxRounds="7" />
        <bpmn:endEvent id="end" />
        <bpmn:sequenceFlow id="flow" sourceRef="start" targetRef="task" dt:when="done" />
        <bpmn:sequenceFlow id="flow2" sourceRef="task" targetRef="end" />
      </bpmn:process>`),
    );

    expect(graph.nodes.find((node) => node.id === 'task')).toMatchObject({
      kind: 'task',
      name: 'Translate',
      block: 'translate',
      provider: 'provider-x',
      model: 'model-y',
      modelRole: 'writer',
      retry: 3,
      maxRounds: 7,
    });
    expect(graph.edges.find((edge) => edge.id === 'flow')).toMatchObject({
      source: 'start',
      target: 'task',
      when: 'done',
    });
  });

  it('round-trips branch condition, order, and default without rewriting legacy when values', async () => {
    const parsed = await parseDefinitions(
      definitions(`
      <bpmn:process id="process">
        <bpmn:exclusiveGateway id="branch" default="fallback" />
        <bpmn:task id="pass" />
        <bpmn:task id="fallbackTarget" />
        <bpmn:sequenceFlow id="passRoute" sourceRef="branch" targetRef="pass" dt:condition="result == &quot;pass&quot;" dt:order="2" />
        <bpmn:sequenceFlow id="fallback" sourceRef="branch" targetRef="fallbackTarget" dt:when="fail" />
      </bpmn:process>`),
    );

    expect(parsed.graph.edges).toEqual([
      {
        id: 'passRoute',
        source: 'branch',
        target: 'pass',
        name: '',
        when: null,
        condition: 'result == "pass"',
        order: 2,
        isDefault: false,
      },
      {
        id: 'fallback',
        source: 'branch',
        target: 'fallbackTarget',
        name: '',
        when: 'fail',
        condition: null,
        order: null,
        isDefault: true,
      },
    ]);

    const saved = await parsed.moddle.toXML(parsed.rootElement);
    expect(saved.xml).toContain('dt:condition="result == &#34;pass&#34;"');
    expect(saved.xml).toContain('dt:order="2"');
    expect(saved.xml).toContain('default="fallback"');
    expect(saved.xml).toContain('dt:when="fail"');
  });

  it('marks intermediate throw events as unsupported', async () => {
    const graph = await readGraph(
      definitions(`
      <bpmn:process id="process">
        <bpmn:intermediateThrowEvent id="throw" dt:block="throw" />
      </bpmn:process>`),
    );

    expect(graph.nodes).toContainEqual(
      expect.objectContaining({ id: 'throw', kind: 'unsupported' }),
    );
  });

  it('marks end events with event definitions as unsupported', async () => {
    const graph = await readGraph(
      definitions(`
      <bpmn:process id="process">
        <bpmn:endEvent id="end" dt:block="finish">
          <bpmn:messageEventDefinition id="message" />
        </bpmn:endEvent>
      </bpmn:process>`),
    );

    expect(graph.nodes).toContainEqual(expect.objectContaining({ id: 'end', kind: 'unsupported' }));
  });

  it('marks collaboration participants as unsupported nodes', async () => {
    const graph = await readGraph(
      definitions(`
      <bpmn:process id="process">
        <bpmn:task id="task" dt:block="translate" />
      </bpmn:process>
      <bpmn:collaboration id="collaboration">
        <bpmn:participant id="participant" processRef="process" />
      </bpmn:collaboration>`),
    );

    expect(graph.nodes).toContainEqual(
      expect.objectContaining({ id: 'participant', kind: 'unsupported' }),
    );
  });

  it('maps a regular BPMN task to task with a null block', async () => {
    const graph = await readGraph(
      definitions(`
      <bpmn:process id="process">
        <bpmn:task id="task" name="Ordinary task" />
      </bpmn:process>`),
    );

    expect(graph.nodes).toContainEqual(
      expect.objectContaining({
        id: 'task',
        kind: 'task',
        block: null,
      }),
    );
  });

  it('maps user tasks, exclusive gateways, and text annotations to their graph kinds', async () => {
    const graph = await readGraph(
      definitions(`
      <bpmn:process id="process">
        <bpmn:userTask id="userTask" />
        <bpmn:exclusiveGateway id="gateway" dt:block="rounds" dt:maxRounds="5" />
        <bpmn:textAnnotation id="note" text="Review this" />
      </bpmn:process>`),
    );

    expect(graph.nodes).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ id: 'userTask', kind: 'userTask' }),
        expect.objectContaining({ id: 'gateway', kind: 'gateway' }),
        expect.objectContaining({ id: 'note', kind: 'note' }),
      ]),
    );
  });

  it('maps wait settings, boundary attachments, and task retry delays', async () => {
    const graph = await readGraph(
      definitions(`
      <bpmn:process id="process">
        <bpmn:serviceTask id="task" dt:block="translate" dt:retryDelays="1,5,15" />
        <bpmn:intermediateCatchEvent id="wait" dt:block="wait" dt:maxWaitMinutes="11520">
          <bpmn:signalEventDefinition signalRef="modelAvailable" />
        </bpmn:intermediateCatchEvent>
        <bpmn:boundaryEvent id="boundary" attachedToRef="task">
          <bpmn:errorEventDefinition errorRef="accountUnavailable" />
        </bpmn:boundaryEvent>
      </bpmn:process>`),
    );

    expect(graph.nodes).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ id: 'task', retryDelays: '1,5,15' }),
        expect.objectContaining({ id: 'wait', kind: 'wait', maxWaitMinutes: 11520 }),
        expect.objectContaining({ id: 'boundary', kind: 'waitBoundary', attachedToRef: 'task' }),
      ]),
    );
  });

  it('round-trips extension attributes without extensionElements', async () => {
    const { moddle, rootElement } = await parseDefinitions(
      definitions(`
      <bpmn:process id="process">
        <bpmn:serviceTask id="task" dt:block="translate" dt:retryDelays="1,5,15" />
        <bpmn:exclusiveGateway id="gateway" dt:maxRounds="5" />
        <bpmn:intermediateCatchEvent id="wait" dt:block="wait" dt:maxWaitMinutes="11520">
          <bpmn:signalEventDefinition signalRef="modelAvailable" />
        </bpmn:intermediateCatchEvent>
        <bpmn:sequenceFlow id="flow" sourceRef="task" targetRef="gateway" dt:when="pass" />
      </bpmn:process>`),
    );

    const { xml } = await moddle.toXML(rootElement);

    expect(xml).toContain('dt:block="translate"');
    expect(xml).toContain('dt:maxRounds="5"');
    expect(xml).toContain('dt:retryDelays="1,5,15"');
    expect(xml).toContain('dt:maxWaitMinutes="11520"');
    expect(xml).toContain('dt:when="pass"');
    expect(xml).not.toContain('extensionElements');
    expect(rootElement).toBeDefined();
  });
});
