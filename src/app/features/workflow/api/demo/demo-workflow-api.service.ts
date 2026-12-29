// Bản thử chạy cả trên web thật nên nằm ở api/demo, không phải testing.
import { Injectable } from '@angular/core';
import { Observable, defer, of, throwError } from 'rxjs';
import { ApiEnvelopeError } from '../../../../core/http/error-message';
import { DEMO_BLOCKS, DEMO_BLOCK_MODELS, DEMO_FUNCTIONS, DEMO_ROLES } from './demo-catalog';
import { DEMO_FLOW_XML } from './demo-flow.xml';
import type {
  BlockDto,
  BlockModelsDto,
  FlowDetailDto,
  FlowSummaryDto,
  ModelRoleDto,
  PromptDto,
  PromptPreviewDto,
  PublishRequest,
  SavePromptRequest,
  SaveDraftRequest,
} from '../../models/workflow.dto';
import { WorkflowApi } from '../workflow-api';

const DEMO_FLOW_KEY = 'translation.chapter';
const DEMO_FLOW_NAME = 'Dịch một chương';
const DEMO_FLOW_SERVICE = 'novel-translate-service';
const DRAFT_STORAGE_PREFIX = 'workflow-demo-draft:';
const DEMO_PROMPT_KEY = 'translation.common';

function assertDemoFlowKey(key: string): void {
  if (key !== DEMO_FLOW_KEY) {
    throw new ApiEnvelopeError('WORKFLOW_NOT_FOUND', 'Không tìm thấy quy trình.', 404, null);
  }
}

interface DemoDraft {
  readonly xml: string;
  readonly revision: number;
}

function parseDraft(serialized: string | null): DemoDraft | null {
  if (serialized === null) return null;

  try {
    const parsed: unknown = JSON.parse(serialized);
    if (
      typeof parsed !== 'object' ||
      parsed === null ||
      !('xml' in parsed) ||
      typeof parsed.xml !== 'string' ||
      !('revision' in parsed) ||
      typeof parsed.revision !== 'number' ||
      !Number.isInteger(parsed.revision) ||
      parsed.revision < 1
    ) return null;

    return { xml: parsed.xml, revision: parsed.revision };
  } catch {
    return null;
  }
}

@Injectable({ providedIn: 'root' })
export class DemoWorkflowApiService extends WorkflowApi {
  override readonly isDemo = true;
  private readonly prompts = new Map<string, PromptDto>([[DEMO_PROMPT_KEY, {
    key: DEMO_PROMPT_KEY,
    version: 1,
    text: 'Translate the provided segments faithfully. Preserve names and formatting.\n\n{{segments}}',
    updatedBy: 'demo',
    updatedAt: '2026-12-29T00:00:00Z',
    history: [],
  }]]);

  override getPrompt(key: string): Observable<PromptDto> {
    return defer(() => {
      const prompt = this.prompts.get(key);
      if (!prompt) throw new ApiEnvelopeError('AI_AGENT_PROMPT_MISSING', 'Prompt not found.', 404, null);
      return of(prompt);
    });
  }

  override savePrompt(key: string, request: SavePromptRequest): Observable<PromptDto> {
    return defer(() => {
      const current = this.prompts.get(key);
      if (!current) throw new ApiEnvelopeError('AI_AGENT_PROMPT_MISSING', 'Prompt not found.', 404, null);
      if (request.baseVersion !== current.version) {
        throw new ApiEnvelopeError('AI_AGENT_PROMPT_CONFLICT', 'Workflow prompt was changed by another user.', 409, null);
      }
      const usedVariables = [...request.text.matchAll(/\{\{([A-Za-z][A-Za-z0-9]*)\}\}/g)]
        .map((match) => match[1])
        .filter((name) => name !== 'schema');
      const declaredVariables = new Set(DEMO_BLOCKS
        .filter((block) => block.prompts.some((prompt) => prompt.key === key))
        .flatMap((block) => (block.variables ?? []).map((variable) => variable.key)));
      const unknownVariable = usedVariables.find((name) => !declaredVariables.has(name));
      if (unknownVariable) {
        throw new ApiEnvelopeError(
          'AI_AGENT_PROMPT_UNKNOWN_VARIABLE', `Unknown prompt variable: ${unknownVariable}`, 400, null,
        );
      }
      const saved: PromptDto = {
        ...current,
        version: current.version + 1,
        text: request.text,
        updatedAt: '2026-12-29T00:00:00Z',
        history: [{
          version: current.version,
          text: current.text,
          updatedBy: current.updatedBy,
          updatedAt: current.updatedAt,
        }, ...current.history],
      };
      this.prompts.set(key, saved);
      return of(saved);
    });
  }

  override previewPrompt(
    blockKey: string,
    service: string,
    drafts: Readonly<Record<string, string>>,
  ): Observable<PromptPreviewDto> {
    return defer(() => {
      const block = DEMO_BLOCKS.find((candidate) => candidate.key === blockKey && candidate.service === service);
      if (!block) throw new ApiEnvelopeError('AI_AGENT_WORKFLOW_BLOCK_NOT_FOUND', 'Block not found.', 404, null);
      const promptText = block.prompts.map((prompt) =>
        drafts[prompt.key] ?? this.prompts.get(prompt.key)?.text ?? '').filter(Boolean).join('\n\n');
      return of({ prompt: promptText.replaceAll('{{segments}}', '[Sample source segments]') });
    });
  }

  override listBlocks(service: string): Observable<readonly BlockDto[]> {
    return of(DEMO_BLOCKS
      .filter((block) => block.service === service)
      .map((block) => ({ ...block, variables: block.variables ?? [] })));
  }

  override listBlockModels(blockKey: string, service: string): Observable<BlockModelsDto> {
    const block = DEMO_BLOCKS.find((candidate) => candidate.key === blockKey && candidate.service === service);
    return of(block?.usesAi ? DEMO_BLOCK_MODELS[blockKey] ?? { models: [], aliases: {} } : {
      models: [],
      aliases: {},
    });
  }

  override listFunctions(service: string): Observable<readonly string[]> {
    return of(service === DEMO_FLOW_SERVICE ? DEMO_FUNCTIONS : []);
  }

  override listModelRoles(): Observable<readonly ModelRoleDto[]> {
    return of(DEMO_ROLES);
  }

  override listFlows(): Observable<readonly FlowSummaryDto[]> {
    return of([{
      key: DEMO_FLOW_KEY,
      name: DEMO_FLOW_NAME,
      publishedVersion: 1,
      hasDraft: parseDraft(localStorage.getItem(`${DRAFT_STORAGE_PREFIX}${DEMO_FLOW_KEY}`)) !== null,
      updatedAt: null,
      service: DEMO_FLOW_SERVICE,
    }]);
  }

  override getFlow(key: string): Observable<FlowDetailDto> {
    return defer(() => {
      assertDemoFlowKey(key);
      const draft = parseDraft(localStorage.getItem(`${DRAFT_STORAGE_PREFIX}${key}`));
      return of({
        key,
        name: DEMO_FLOW_NAME,
        xml: draft?.xml ?? DEMO_FLOW_XML,
        publishedVersion: 1,
        hasDraft: draft !== null,
        revision: draft?.revision ?? 0,
        startGives: ['source'],
        endNeeds: ['translation'],
        service: DEMO_FLOW_SERVICE,
      });
    });
  }

  override saveDraft(
    key: string,
    request: SaveDraftRequest,
  ): Observable<{ readonly revision: number }> {
    return defer(() => {
      assertDemoFlowKey(key);
      const storageKey = `${DRAFT_STORAGE_PREFIX}${key}`;
      const currentRevision = parseDraft(localStorage.getItem(storageKey))?.revision ?? 0;
      if (request.revision !== currentRevision) {
        throw new ApiEnvelopeError(
          'WORKFLOW_REVISION_CONFLICT',
          'Bản nháp đã được cập nhật ở nơi khác.',
          409,
          null,
        );
      }

      const revision = currentRevision + 1;
      localStorage.setItem(storageKey, JSON.stringify({ xml: request.xml, revision }));
      return of({ revision });
    });
  }

  override discardDraft(key: string): Observable<void> {
    return defer(() => {
      assertDemoFlowKey(key);
      localStorage.removeItem(`${DRAFT_STORAGE_PREFIX}${key}`);
      return of(undefined);
    });
  }

  override publishFlow(
    key: string,
    request: PublishRequest,
  ): Observable<{ readonly version: number }> {
    return throwError(() => new ApiEnvelopeError(
      'WORKFLOW_DEMO',
      'Phát hành không khả dụng trong bản thử.',
      null,
      { key, revision: request.revision },
    ));
  }
}
