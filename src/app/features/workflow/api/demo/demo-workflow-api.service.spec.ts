import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { beforeEach, describe, expect, it } from 'vitest';
import { ApiEnvelopeError } from '../../../../core/http/error-message';
import { DEVTOOL_MODDLE } from '../../../../shared/ui/patterns/bpmn-editor/dt-moddle';
import { toFlowGraph } from '../../../../shared/ui/patterns/bpmn-editor/bpmn-graph';
import { checkFlow } from '../../models/flow-check';
import { DEMO_BLOCKS, DEMO_ROLES } from './demo-catalog';
import { WorkflowApi } from '../workflow-api';
import { WorkflowApiService } from '../workflow-api.service';
import { DEMO_FLOW_XML } from './demo-flow.xml';
import { DemoWorkflowApiService } from './demo-workflow-api.service';
import { provideWorkflowApi } from '../workflow-api.providers';

interface BpmnModdleInstance {
  fromXML(xml: string): Promise<{ rootElement: BpmnModdleDefinitions; warnings: readonly unknown[] }>;
}

interface BpmnModdleElement {
  readonly $type: string;
  readonly id?: string;
  readonly bpmnElement?: BpmnModdleElement;
  readonly flowElements?: readonly BpmnModdleElement[];
  readonly diagrams?: readonly {
    readonly plane?: { readonly planeElement?: readonly BpmnModdleElement[] };
  }[];
  readonly rootElements?: readonly BpmnModdleElement[];
}

type BpmnModdleDefinitions = BpmnModdleElement;

type BpmnModdleConstructor = new (packages: { dt: typeof DEVTOOL_MODDLE }) => BpmnModdleInstance;

describe('DemoWorkflowApiService', () => {
  beforeEach(() => localStorage.clear());

  it('parses the sample XML and reports no flow problems', async () => {
    const moddleModule = (await import('bpmn-moddle' as string)) as unknown as {
      BpmnModdle: BpmnModdleConstructor;
    };
    const moddle = new moddleModule.BpmnModdle({ dt: DEVTOOL_MODDLE });
    const { rootElement, warnings } = await moddle.fromXML(DEMO_FLOW_XML);
    const graph = toFlowGraph(rootElement as Parameters<typeof toFlowGraph>[0]);
    const process = rootElement.rootElements?.find((element) => element.$type === 'bpmn:Process');
    const processElements = process?.flowElements ?? [];
    const planeElements = rootElement.diagrams?.[0]?.plane?.planeElement ?? [];
    const flowNodeIds = processElements
      .filter((element) => element.$type !== 'bpmn:SequenceFlow')
      .map((element) => element.id)
      .sort();
    const sequenceFlowIds = processElements
      .filter((element) => element.$type === 'bpmn:SequenceFlow')
      .map((element) => element.id)
      .sort();
    const shapeNodeIds = planeElements
      .filter((element) => element.$type === 'bpmndi:BPMNShape')
      .map((element) => element.bpmnElement?.id)
      .sort();
    const diagramSequenceFlowIds = planeElements
      .filter((element) => element.$type === 'bpmndi:BPMNEdge')
      .map((element) => element.bpmnElement?.id)
      .sort();

    expect(warnings).toEqual([]);
    expect(shapeNodeIds).toEqual(flowNodeIds);
    expect(diagramSequenceFlowIds).toEqual(sequenceFlowIds);
    expect(checkFlow(graph, {
      blocks: new Map(DEMO_BLOCKS.map((block) => [block.key, block])),
      roleKeys: new Set(DEMO_ROLES.map((role) => role.key)),
      startGives: ['source'],
      endNeeds: ['translation'],
    })).toEqual([]);
  });

  it('saves a draft and returns its XML, draft state, and incremented revision', async () => {
    const api = new DemoWorkflowApiService();
    const initialFlow = await firstValueFrom(api.getFlow('translation.chapter'));
    const xml = '<bpmn:definitions id="saved" />';

    const saved = await firstValueFrom(api.saveDraft('translation.chapter', {
      xml,
      revision: initialFlow.revision,
    }));
    const flow = await firstValueFrom(api.getFlow('translation.chapter'));

    expect(flow.xml).toBe(xml);
    expect(flow.hasDraft).toBe(true);
    expect(flow.revision).toBe(initialFlow.revision + 1);
    expect(saved.revision).toBe(flow.revision);
  });

  it('rejects a stale revision from another instance without changing the saved draft', async () => {
    const firstApi = new DemoWorkflowApiService();
    const secondApi = new DemoWorkflowApiService();
    const initialFlow = await firstValueFrom(firstApi.getFlow('translation.chapter'));
    const currentXml = '<bpmn:definitions id="current" />';
    await firstValueFrom(secondApi.saveDraft('translation.chapter', {
      xml: currentXml,
      revision: initialFlow.revision,
    }));

    await expect(firstValueFrom(firstApi.saveDraft('translation.chapter', {
      xml: '<bpmn:definitions id="stale" />',
      revision: initialFlow.revision,
    }))).rejects.toMatchObject({ errorCode: 'WORKFLOW_REVISION_CONFLICT' });
    await expect(firstValueFrom(firstApi.getFlow('translation.chapter'))).resolves.toMatchObject({ xml: currentXml });
  });

  it('rejects getFlow, saveDraft, and discardDraft for an unknown flow key', async () => {
    const api = new DemoWorkflowApiService();
    const unknownKey = 'missing.flow';
    const results = await Promise.all([
      firstValueFrom(api.getFlow(unknownKey)).catch((error: unknown) => error),
      firstValueFrom(api.saveDraft(unknownKey, { xml: '<xml />', revision: 0 }))
        .catch((error: unknown) => error),
      firstValueFrom(api.discardDraft(unknownKey)).catch((error: unknown) => error),
    ]);

    for (const result of results) {
      expect(result).toBeInstanceOf(ApiEnvelopeError);
      expect(result).toMatchObject({ errorCode: 'WORKFLOW_NOT_FOUND', status: 404, data: null });
    }
  });

  it('loads, previews, saves, and tracks demo prompt revisions', async () => {
    const api = new DemoWorkflowApiService();
    const initial = await firstValueFrom(api.getPrompt('translation.common'));
    const preview = await firstValueFrom(api.previewPrompt('translate', 'novel-translate-service', {
      'translation.common': 'Draft {{segments}}',
    }));
    const saved = await firstValueFrom(api.savePrompt('translation.common', {
      text: 'Saved {{segments}}', baseVersion: initial.version,
    }));

    expect(preview.prompt).toContain('Draft [Sample source segments]');
    expect(saved.version).toBe(initial.version + 1);
    expect(saved.history[0]?.text).toBe(initial.text);
  });

  it('rejects unknown prompt variables and stale demo prompt versions', async () => {
    const api = new DemoWorkflowApiService();

    await expect(firstValueFrom(api.savePrompt('translation.common', {
      text: 'Unknown {{mystery}}', baseVersion: 1,
    }))).rejects.toMatchObject({ errorCode: 'AI_AGENT_PROMPT_UNKNOWN_VARIABLE' });
    await expect(firstValueFrom(api.savePrompt('translation.common', {
      text: 'Stale {{segments}}', baseVersion: 0,
    }))).rejects.toMatchObject({ errorCode: 'AI_AGENT_PROMPT_CONFLICT' });
  });

  it('discards a draft and returns the sample XML', async () => {
    const api = new DemoWorkflowApiService();
    const initialFlow = await firstValueFrom(api.getFlow('translation.chapter'));
    await firstValueFrom(api.saveDraft('translation.chapter', {
      xml: '<bpmn:definitions id="draft" />',
      revision: initialFlow.revision,
    }));

    await firstValueFrom(api.discardDraft('translation.chapter'));

    await expect(firstValueFrom(api.getFlow('translation.chapter'))).resolves.toMatchObject({
      xml: DEMO_FLOW_XML,
      hasDraft: false,
    });
  });

  it('rejects publishing with WORKFLOW_DEMO', async () => {
    const api = new DemoWorkflowApiService();
    const flow = await firstValueFrom(api.getFlow('translation.chapter'));

    await expect(firstValueFrom(api.publishFlow('translation.chapter', { revision: flow.revision })))
      .rejects.toMatchObject({ errorCode: 'WORKFLOW_DEMO' });
  });

  it('ignores corrupted local draft data and returns the sample XML', async () => {
    localStorage.setItem('workflow-demo-draft:translation.chapter', '{invalid');

    await expect(firstValueFrom(new DemoWorkflowApiService().getFlow('translation.chapter'))).resolves.toMatchObject({
      xml: DEMO_FLOW_XML,
      hasDraft: false,
    });
  });

  it('provides WorkflowApiService when mock mode is disabled', () => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), ...provideWorkflowApi(false)] });

    expect(TestBed.inject(WorkflowApi)).toBeInstanceOf(WorkflowApiService);
  });

  it('provides blocks, models, aliases, and functions for the requested service', async () => {
    const api = new DemoWorkflowApiService();
    const [blocks, models, functions] = await Promise.all([
      firstValueFrom(api.listBlocks('novel-translate-service')),
      firstValueFrom(api.listBlockModels('translate', 'novel-translate-service')),
      firstValueFrom(api.listFunctions('novel-translate-service')),
    ]);

    expect(blocks.find((block) => block.key === 'translate')?.variables?.length).toBeGreaterThan(0);
    expect(blocks.every((block) => Array.isArray(block.variables))).toBe(true);
    expect(models.models.length).toBeGreaterThan(0);
    expect(models.aliases['translate']).toEqual(expect.objectContaining({ provider: expect.any(String), model: expect.any(String) }));
    expect(functions).toContain('translate');
  });
});
