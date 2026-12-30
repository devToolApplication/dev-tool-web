import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { ApiEnvelopeError } from '@core/http/error-message';
import { environment } from '../../../../enviroment/environment';
import type { BlockDto } from '../models/workflow.dto';
import { WorkflowApiService } from './workflow-api.service';

const baseUrl = environment.apiUrl.adminAiGenerator;

describe('WorkflowApiService', () => {
  let api: WorkflowApiService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    api = TestBed.inject(WorkflowApiService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('lists workflow blocks', async () => {
    const block: BlockDto = {
      key: 'translate',
      service: 'novel-translate-service',
      group: { vi: 'Dịch', en: 'Translation' },
      name: { vi: 'Dịch chương', en: 'Translate chapter' },
      description: { vi: 'Dịch nội dung', en: 'Translate content' },
      kind: 'service',
      needs: [],
      gives: [],
      revokes: [],
      outcomes: [],
      usesAi: true,
      defaultModelRole: 'translate',
      prompts: [{ key: 'chapter', name: { vi: 'Chương', en: 'Chapter' } }],
      variables: [{ key: 'source', label: { vi: 'Câu gốc', en: 'Source text' } }],
      live: true,
    };
    const result = firstValueFrom(api.listBlocks('novel-translate-service'));
    const request = http.expectOne(`${baseUrl}/workflow-blocks?service=novel-translate-service`);

    expect(request.request.method).toBe('GET');
    expect(request.request.body).toBeNull();
    request.flush({ status: 200, data: [block] });

    await expect(result).resolves.toEqual([block]);
  });

  it('lists block model options and aliases for a service', async () => {
    const data = {
      models: [{ provider: 'openai', model: 'gpt-test' }],
      aliases: { translate: { provider: 'openai', model: 'gpt-test' } },
    };
    const result = firstValueFrom(api.listBlockModels('translate/chapter', 'novel-translate-service'));
    const request = http.expectOne(
      `${baseUrl}/workflow-blocks/translate%2Fchapter/models?service=novel-translate-service`,
    );

    expect(request.request.method).toBe('GET');
    request.flush({ status: 200, data });

    await expect(result).resolves.toEqual(data);
  });

  it('normalizes variables missing from legacy block responses to an empty list', async () => {
    const block: Omit<BlockDto, 'variables'> = {
      key: 'legacy', service: 'novel-translate-service',
      group: { vi: 'Dịch', en: 'Translation' },
      name: { vi: 'Dịch', en: 'Translate' },
      description: { vi: 'Dịch', en: 'Translate' }, kind: 'service',
      needs: [], gives: [], revokes: [], outcomes: [], usesAi: false,
      defaultModelRole: null, prompts: [], live: true,
    };
    const result = firstValueFrom(api.listBlocks('novel-translate-service'));
    const request = http.expectOne(`${baseUrl}/workflow-blocks?service=novel-translate-service`);
    request.flush({ status: 200, data: [block] });

    await expect(result).resolves.toEqual([{ ...block, variables: [] }]);
  });

  it('lists workflow functions for a service', async () => {
    const result = firstValueFrom(api.listFunctions('novel-translate-service'));
    const request = http.expectOne(`${baseUrl}/workflow-functions?service=novel-translate-service`);

    expect(request.request.method).toBe('GET');
    request.flush({ status: 200, data: ['translate', 'summarize'] });

    await expect(result).resolves.toEqual(['translate', 'summarize']);
  });

  it('lists model roles', async () => {
    const result = firstValueFrom(api.listModelRoles());
    const request = http.expectOne(`${baseUrl}/workflow-model-roles`);

    expect(request.request.method).toBe('GET');
    expect(request.request.body).toBeNull();
    request.flush({ status: 200, data: [{ key: 'review' }] });

    await expect(result).resolves.toEqual([{ key: 'review' }]);
  });

  it('lists workflows', async () => {
    const result = firstValueFrom(api.listFlows());
    const request = http.expectOne(`${baseUrl}/workflows`);

    expect(request.request.method).toBe('GET');
    expect(request.request.body).toBeNull();
    request.flush({ status: 200, data: [{ key: 'chapter' }] });

    await expect(result).resolves.toEqual([{ key: 'chapter' }]);
  });

  it('gets an encoded workflow key', async () => {
    const result = firstValueFrom(api.getFlow('a/b'));
    const request = http.expectOne(`${baseUrl}/workflows/a%2Fb`);

    expect(request.request.method).toBe('GET');
    expect(request.request.body).toBeNull();
    request.flush({ status: 200, data: { key: 'a/b', xml: '<definitions />' } });

    await expect(result).resolves.toEqual({ key: 'a/b', xml: '<definitions />' });
  });

  it('saves a workflow draft', async () => {
    const requestBody = { xml: '<definitions />', revision: 3 };
    const result = firstValueFrom(api.saveDraft('chapter', requestBody));
    const request = http.expectOne(`${baseUrl}/workflows/chapter/draft`);

    expect(request.request.method).toBe('PUT');
    expect(request.request.body).toEqual(requestBody);
    request.flush({ status: 200, data: { revision: 4 } });

    await expect(result).resolves.toEqual({ revision: 4 });
  });

  it('discards a draft when the response has no data', async () => {
    const result = firstValueFrom(api.discardDraft('chapter'));
    const request = http.expectOne(`${baseUrl}/workflows/chapter/draft`);

    expect(request.request.method).toBe('DELETE');
    expect(request.request.body).toBeNull();
    request.flush({ status: 200 });

    await expect(result).resolves.toBeUndefined();
  });

  it('publishes a workflow', async () => {
    const requestBody = { revision: 4 };
    const result = firstValueFrom(api.publishFlow('chapter', requestBody));
    const request = http.expectOne(`${baseUrl}/workflows/chapter/publish`);

    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual(requestBody);
    request.flush({ status: 200, data: { version: 2 } });

    await expect(result).resolves.toEqual({ version: 2 });
  });

  it('gets a prompt and its history', async () => {
    const data = {
      key: 'translation.common', version: 3, text: 'Translate {{segments}}', updatedBy: 'editor',
      updatedAt: '2026-12-29T00:00:00Z',
      history: [{ version: 2, text: 'Old {{segments}}', updatedBy: 'editor', updatedAt: '2026-12-28T00:00:00Z' }],
    };
    const result = firstValueFrom(api.getPrompt('translation.common'));
    const request = http.expectOne(`${baseUrl}/workflow-prompts/translation.common`);

    expect(request.request.method).toBe('GET');
    request.flush({ status: 200, data });

    await expect(result).resolves.toEqual(data);
  });

  it('saves a prompt with its base version', async () => {
    const body = { text: 'Updated {{segments}}', baseVersion: 3 };
    const result = firstValueFrom(api.savePrompt('translation.common', body));
    const request = http.expectOne(`${baseUrl}/workflow-prompts/translation.common`);

    expect(request.request.method).toBe('PUT');
    expect(request.request.body).toEqual(body);
    request.flush({ status: 200, data: { key: 'translation.common', version: 4, text: body.text, history: [] } });

    await expect(result).resolves.toMatchObject({ key: 'translation.common', version: 4, text: body.text });
  });

  it('previews the complete prompt using draft overrides and the service query', async () => {
    const drafts = { 'translation.common': 'Draft {{segments}}' };
    const result = firstValueFrom(api.previewPrompt('translate', 'novel-translate-service', drafts));
    const request = http.expectOne(
      `${baseUrl}/workflow-blocks/translate/prompt-preview?service=novel-translate-service`,
    );

    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({ drafts });
    request.flush({ status: 200, data: { prompt: 'Expanded prompt' } });

    await expect(result).resolves.toEqual({ prompt: 'Expanded prompt' });
  });

  it('throws ApiEnvelopeError when the envelope contains an errorCode', async () => {
    const result = firstValueFrom(api.listBlocks('novel-translate-service'));
    const request = http.expectOne(`${baseUrl}/workflow-blocks?service=novel-translate-service`);

    request.flush({ status: 200, errorCode: 'WORKFLOW_INVALID', errorMessage: 'Invalid workflow', data: [] });

    await expect(result).rejects.toBeInstanceOf(ApiEnvelopeError);
  });
});
