import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { Subject, of, throwError } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { WorkflowApi } from '../../api/workflow-api';
import type { FlowGraph } from '../../../../shared/ui/patterns/bpmn-editor/bpmn-editor.models';
import type {
  BlockDto,
  FlowDetailDto,
  ModelRoleDto,
} from '../../models/workflow.dto';
import { FlowEditorStore } from './flow-editor.store';

const flow: FlowDetailDto = {
  key: 'translation.chapter',
  name: 'Dịch một chương',
  xml: '<definitions id="original" />',
  publishedVersion: 1,
  hasDraft: true,
  revision: 1,
  startGives: [],
  endNeeds: [],
  service: 'translation',
};

const block: BlockDto = {
  key: 'translate',
  service: 'translation',
  group: { vi: 'Dịch', en: 'Translate' },
  name: { vi: 'Dịch', en: 'Translate' },
  description: { vi: 'Dịch văn bản', en: 'Translate text' },
  kind: 'service',
  needs: [],
  gives: [],
  revokes: [],
  outcomes: [],
  usesAi: true,
  defaultModelRole: null,
  prompts: [],
  live: true,
};

const role: ModelRoleDto = {
  key: 'translator',
  name: { vi: 'Người dịch', en: 'Translator' },
  hint: { vi: 'Dịch văn bản', en: 'Translate text' },
};

const graph: FlowGraph = {
  nodes: [
    { id: 'start', kind: 'start', name: 'Bắt đầu', block: null, modelRole: null, retry: null, maxRounds: null },
    { id: 'done', kind: 'end', name: 'Xong', block: 'done', modelRole: null, retry: null, maxRounds: null },
  ],
  edges: [{
    id: 'to-done', source: 'start', target: 'done', name: '', when: null,
    condition: null, order: null, isDefault: false,
  }],
};

const editedGraph: FlowGraph = {
  ...graph,
  nodes: [graph.nodes[0], { ...graph.nodes[1], name: 'Đã sửa' }],
};

function setup(api: Partial<Record<keyof WorkflowApi, unknown>> = {}) {
  TestBed.resetTestingModule();
  TestBed.configureTestingModule({
    providers: [
      FlowEditorStore,
      {
        provide: WorkflowApi,
        useValue: {
          isDemo: false,
          listBlocks: () => of([block]),
          listBlockModels: () => of({ models: [], aliases: {} }),
          listFunctions: () => of([]),
          listModelRoles: () => of([role]),
          getFlow: () => of(flow),
          saveDraft: () => of({ revision: 2 }),
          discardDraft: () => of(undefined),
          publishFlow: () => of({ version: 2 }),
          ...api,
        },
      },
    ],
  });
  return TestBed.inject(FlowEditorStore);
}

function loadEditor(store: FlowEditorStore): void {
  store.load(flow.key);
  store.graphLoaded(graph);
}

describe('FlowEditorStore', () => {
  it('loads flow before service catalogs and loads models for AI blocks in the graph', () => {
    const calls: string[] = [];
    const models = { models: [{ provider: 'test', model: 'small' }], aliases: {} };
    const store = setup({
      getFlow: (key: string) => {
        calls.push(`flow:${key}`);
        return of(flow);
      },
      listBlocks: (service: string) => {
        calls.push(`blocks:${service}`);
        return of([block]);
      },
      listFunctions: (service: string) => {
        calls.push(`functions:${service}`);
        return of(['translate']);
      },
      listBlockModels: (blockKey: string, service: string) => {
        calls.push(`models:${blockKey}:${service}`);
        return of(models);
      },
    });

    store.load(flow.key);
    expect(calls.slice(0, 3)).toEqual([
      `flow:${flow.key}`,
      'blocks:translation',
      'functions:translation',
    ]);
    store.graphLoaded({
      ...graph,
      nodes: [...graph.nodes, {
        id: 'ai', kind: 'task', name: 'Translate', block: 'translate',
        modelRole: null, retry: null, maxRounds: null,
      }],
    });

    expect(store.modelsByBlock().get('translate')).toEqual(models);
    expect(store.functions()).toEqual(['translate']);
    expect(calls).toContain('models:translate:translation');

    store.blockChosen('translate');
    expect(calls.filter((call) => call === 'models:translate:translation')).toHaveLength(2);
  });

  it('uses the legacy service and tolerates model and function catalog failures', () => {
    const legacyFlow = { ...flow, service: undefined };
    const listBlocks = vi.fn(() => of([block]));
    const store = setup({
      getFlow: () => of(legacyFlow),
      listBlocks,
      listBlockModels: () => throwError(() => new Error('models unavailable')),
      listFunctions: () => throwError(() => new Error('functions unavailable')),
    });

    store.load(flow.key);
    store.graphLoaded({
      ...graph,
      nodes: [...graph.nodes, {
        id: 'ai', kind: 'task', name: 'Translate', block: 'translate',
        modelRole: null, retry: null, maxRounds: null,
      }],
    });

    expect(listBlocks).toHaveBeenCalledWith('novel-translate-service');
    expect(store.detail()?.key).toBe(flow.key);
    expect(store.loadError()).toBeNull();
    expect(store.functions()).toEqual([]);
    expect(store.modelsByBlock().get('translate')).toEqual({ models: [], aliases: {} });
  });

  it('ignores a model response after another flow is loaded', () => {
    const modelsResponse = new Subject<{ models: readonly { provider: string; model: string }[]; aliases: Record<string, { provider: string; model: string }> }>();
    const store = setup({
      listBlockModels: () => modelsResponse,
      getFlow: (key: string) => of({ ...flow, key }),
    });
    store.load(flow.key);
    store.graphLoaded({
      ...graph,
      nodes: [...graph.nodes, {
        id: 'ai', kind: 'task', name: 'Translate', block: 'translate',
        modelRole: null, retry: null, maxRounds: null,
      }],
    });
    store.load('flow-b');
    modelsResponse.next({ models: [{ provider: 'old', model: 'stale' }], aliases: {} });

    expect(store.modelsByBlock().size).toBe(0);
  });

  it('loads flow before blocks and roles and stops loading only after required catalogs succeed', () => {
    const flowResponse = new Subject<FlowDetailDto>();
    const blocksResponse = new Subject<readonly BlockDto[]>();
    const rolesResponse = new Subject<readonly ModelRoleDto[]>();
    const getFlow = vi.fn(() => flowResponse);
    const listBlocks = vi.fn(() => blocksResponse);
    const listModelRoles = vi.fn(() => rolesResponse);
    const store = setup({ getFlow, listBlocks, listModelRoles });

    store.load(flow.key);

    expect(getFlow).toHaveBeenCalledWith(flow.key);
    expect(listBlocks).not.toHaveBeenCalled();
    flowResponse.next(flow);
    flowResponse.complete();
    expect(listBlocks).toHaveBeenCalledWith('translation');
    expect(listModelRoles).toHaveBeenCalledOnce();
    expect(store.isLoading()).toBe(true);
    blocksResponse.next([block]);
    blocksResponse.complete();
    expect(store.isLoading()).toBe(true);
    rolesResponse.next([role]);
    rolesResponse.complete();

    expect(store.isLoading()).toBe(false);
    expect(store.detail()).toEqual(flow);
    expect(store.blocks()).toEqual([block]);
    expect(store.roles()).toEqual([role]);
    expect(store.xml()).toBe(flow.xml);
    expect(store.diagramKey()).toBe(1);
  });

  it('stores the load error when any required API call fails', () => {
    const error = new HttpErrorResponse({
      status: 503,
      error: { errorMessage: 'Flow service unavailable' },
    });
    const store = setup({ listBlocks: () => throwError(() => error) });

    store.load(flow.key);

    expect(store.isLoading()).toBe(false);
    expect(store.loadError()).toBe('Flow service unavailable');
  });

  it('drops an earlier load response when a newer load has started', () => {
    const firstResponse = new Subject<FlowDetailDto>();
    const latestFlow = { ...flow, name: 'Luồng mới', xml: '<definitions id="latest" />' };
    const latestResponse = new Subject<FlowDetailDto>();
    const getFlow = vi.fn().mockReturnValueOnce(firstResponse).mockReturnValueOnce(latestResponse);
    const store = setup({ getFlow });

    store.load('first');
    store.load('latest');
    latestResponse.next(latestFlow);
    latestResponse.complete();
    firstResponse.next(flow);
    firstResponse.complete();

    expect(store.detail()).toEqual(latestFlow);
    expect(store.xml()).toBe(latestFlow.xml);
    expect(store.diagramKey()).toBe(1);
    expect(store.isLoading()).toBe(false);
  });

  it('marks graph edits dirty and saves a new revision without changing the loaded XML', () => {
    const saveDraft = vi.fn(() => of({ revision: 2 }));
    const store = setup({ saveDraft });
    loadEditor(store);
    store.graphEdited(editedGraph);

    expect(store.isDirty()).toBe(true);
    expect(store.canSave()).toBe(true);
    store.save('<definitions id="edited" />');

    expect(saveDraft).toHaveBeenCalledWith(flow.key, {
      xml: '<definitions id="edited" />',
      revision: 1,
    });
    expect(store.detail()?.revision).toBe(2);
    expect(store.isDirty()).toBe(false);
    expect(store.xml()).toBe(flow.xml);
  });

  it('ignores a second save while the first save is in flight', () => {
    const saveResponse = new Subject<{ readonly revision: number }>();
    const saveDraft = vi.fn(() => saveResponse);
    const store = setup({ saveDraft });
    loadEditor(store);
    store.graphEdited(editedGraph);

    store.save('<definitions id="edited" />');
    store.save('<definitions id="edited-again" />');

    expect(store.isSaving()).toBe(true);
    expect(saveDraft).toHaveBeenCalledOnce();
    saveResponse.next({ revision: 2 });
    saveResponse.complete();
    expect(store.isSaving()).toBe(false);
  });

  it('does not apply an old save response to a newly loaded flow', () => {
    const saveResponse = new Subject<{ readonly revision: number }>();
    const latestFlow = { ...flow, key: 'flow-b', name: 'Luồng B', revision: 10 };
    const store = setup({
      getFlow: (key: string) => of(key === 'flow-b' ? latestFlow : flow),
      saveDraft: () => saveResponse,
    });
    loadEditor(store);
    store.graphEdited(editedGraph);

    store.save('<definitions id="edited" />');
    store.load('flow-b');
    expect(store.detail()?.key).toBe('flow-b');
    saveResponse.next({ revision: 2 });
    saveResponse.complete();

    expect(store.detail()?.revision).toBe(10);
    expect(store.isSaving()).toBe(false);
  });

  it('keeps edits made during a save dirty after the save succeeds', () => {
    const saveResponse = new Subject<{ readonly revision: number }>();
    const store = setup({ saveDraft: () => saveResponse });
    loadEditor(store);
    store.graphEdited(editedGraph);

    store.save('<definitions id="edited" />');
    store.graphEdited(graph);
    saveResponse.next({ revision: 2 });
    saveResponse.complete();

    expect(store.detail()?.revision).toBe(2);
    expect(store.isDirty()).toBe(true);
  });

  it('preserves the graph and dirty state after a revision conflict', () => {
    const error = new HttpErrorResponse({
      status: 409,
      error: { errorMessage: 'Draft changed elsewhere' },
    });
    const store = setup({ saveDraft: () => throwError(() => error) });
    loadEditor(store);
    store.graphEdited(editedGraph);

    store.save('<definitions id="edited" />');

    expect(store.hasConflict()).toBe(true);
    expect(store.isDirty()).toBe(true);
    expect(store.graph()).toBe(editedGraph);
    expect(store.actionError()).toBe('Draft changed elsewhere');
  });

  it('saves dirty XML before publishing with the returned revision', () => {
    const calls: string[] = [];
    const saveDraft = vi.fn(() => {
      calls.push('save');
      return of({ revision: 2 });
    });
    const publishFlow = vi.fn((_key: string, request: { readonly revision: number }) => {
      calls.push(`publish:${request.revision}`);
      return of({ version: 2 });
    });
    const store = setup({ saveDraft, publishFlow });
    loadEditor(store);
    store.graphEdited(editedGraph);

    store.publish('<definitions id="edited" />');

    expect(calls).toEqual(['save', 'publish:2']);
    expect(saveDraft).toHaveBeenCalledWith(flow.key, {
      xml: '<definitions id="edited" />',
      revision: 1,
    });
    expect(publishFlow).toHaveBeenCalledWith(flow.key, { revision: 2 });
    expect(store.detail()?.publishedVersion).toBe(2);
    expect(store.detail()?.hasDraft).toBe(false);
    expect(store.isDirty()).toBe(false);
  });

  it('does not apply an old publish response to a newly loaded flow', () => {
    const publishResponse = new Subject<{ readonly version: number }>();
    const latestFlow = { ...flow, key: 'flow-b', name: 'Luồng B', revision: 10 };
    const store = setup({
      getFlow: (key: string) => of(key === 'flow-b' ? latestFlow : flow),
      publishFlow: () => publishResponse,
    });
    loadEditor(store);

    store.publish(flow.xml);
    store.load('flow-b');
    publishResponse.next({ version: 99 });
    publishResponse.complete();

    expect(store.detail()?.key).toBe('flow-b');
    expect(store.detail()?.publishedVersion).toBe(1);
    expect(store.isSaving()).toBe(false);
  });

  it('does not publish when saving the edited XML fails', () => {
    const error = new HttpErrorResponse({ status: 503, error: { errorMessage: 'Save failed' } });
    const publishFlow = vi.fn(() => of({ version: 2 }));
    const store = setup({ saveDraft: () => throwError(() => error), publishFlow });
    loadEditor(store);
    store.graphEdited(editedGraph);

    store.publish('<definitions id="edited" />');

    expect(publishFlow).not.toHaveBeenCalled();
    expect(store.isDirty()).toBe(true);
    expect(store.actionError()).toBe('Save failed');
  });

  it('exposes backend validation errors when saving the draft fails during publish', () => {
    const error = new HttpErrorResponse({
      status: 422,
      error: {
        errorMessage: 'Draft rejected',
        data: { errors: [{ field: 'draft', code: 'WORKFLOW_INVALID', message: 'Draft rejected' }] },
      },
    });
    const publishFlow = vi.fn(() => of({ version: 2 }));
    const store = setup({ saveDraft: () => throwError(() => error), publishFlow });
    loadEditor(store);
    store.graphEdited(editedGraph);

    store.publish('<definitions id="edited" />');

    expect(publishFlow).not.toHaveBeenCalled();
    expect(store.validationErrors()).toEqual([
      { field: 'draft', code: 'WORKFLOW_INVALID', message: 'Draft rejected' },
    ]);
  });

  it('exposes element errors returned by a failed publish', () => {
    const error = new HttpErrorResponse({
      status: 422,
      error: {
        errorMessage: 'Invalid workflow',
        data: {
          errors: [{
            field: 'done',
            code: 'END_NEED_MISSING',
            message: 'Missing required data',
            allowed: ['translation'],
          }],
        },
      },
    });
    const store = setup({ publishFlow: () => throwError(() => error) });
    loadEditor(store);

    store.publish(flow.xml);

    expect(store.validationErrors()).toEqual([{
      field: 'done',
      code: 'END_NEED_MISSING',
      message: 'Missing required data',
      allowed: ['translation'],
    }]);
  });

  it('shows the editing-role message when saving is forbidden', () => {
    const error = new HttpErrorResponse({ status: 403 });
    const store = setup({ saveDraft: () => throwError(() => error) });
    loadEditor(store);
    store.graphEdited(editedGraph);

    store.save('<definitions id="edited" />');

    expect(store.actionError()).toBe('workflow.error.writeForbidden');
  });

  it('marks the backend draft conflict code as a conflict after publish', () => {
    const error = new HttpErrorResponse({
      status: 409,
      error: {
        errorCode: 'AI_AGENT_WORKFLOW_DRAFT_CONFLICT',
        errorMessage: 'Workflow draft was changed by another user',
      },
    });
    const store = setup({ publishFlow: () => throwError(() => error) });
    loadEditor(store);

    store.publish(flow.xml);

    expect(store.hasConflict()).toBe(true);
    expect(store.actionError()).toBe('Workflow draft was changed by another user');
  });

  it('marks a failed import broken and disables save and publish', () => {
    const store = setup();
    loadEditor(store);
    store.graphEdited(editedGraph);

    store.importFailed();

    expect(store.isBroken()).toBe(true);
    expect(store.canSave()).toBe(false);
    expect(store.canPublish()).toBe(false);
  });

  it('clears XML before reloading on discard and advances diagramKey for identical XML', () => {
    const reloadResponse = new Subject<FlowDetailDto>();
    const getFlow = vi.fn().mockReturnValueOnce(of(flow)).mockReturnValueOnce(reloadResponse);
    const store = setup({ getFlow });
    loadEditor(store);
    const initialDiagramKey = store.diagramKey();

    store.discard();

    expect(store.xml()).toBe('');
    expect(store.diagramKey()).toBe(initialDiagramKey);
    reloadResponse.next(flow);
    reloadResponse.complete();

    expect(store.xml()).toBe(flow.xml);
    expect(store.diagramKey()).toBe(initialDiagramKey + 1);
    expect(store.isDirty()).toBe(false);
  });

  it('keeps the loaded XML and the unsaved edits when discarding fails', () => {
    const response = new Subject<void>();
    const store = setup({ discardDraft: () => response });
    loadEditor(store);
    store.graphEdited(editedGraph);

    store.discard();
    expect(store.xml()).toBe(flow.xml);

    response.error(new HttpErrorResponse({ status: 503, error: { errorMessage: 'Discard failed' } }));

    expect(store.xml()).toBe(flow.xml);
    expect(store.graph()).toBe(editedGraph);
    expect(store.isDirty()).toBe(true);
    expect(store.actionError()).toBe('Discard failed');
  });

  it('never allows publish in demo mode', () => {
    const store = setup({ isDemo: true });
    loadEditor(store);
    store.graphEdited(editedGraph);

    expect(store.canPublish()).toBe(false);
  });
});
