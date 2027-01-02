import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../../../enviroment/environment';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { FlowDiagramApiService } from './flow-diagram-api.service';

describe('FlowDiagramApiService', () => {
  let http: HttpTestingController;
  let service: FlowDiagramApiService;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    http = TestBed.inject(HttpTestingController);
    service = TestBed.inject(FlowDiagramApiService);
  });

  afterEach(() => http.verify());

  it('lists only workflows with a published version', () => {
    let result: readonly unknown[] | undefined;
    service.flows().subscribe((flows) => (result = flows));

    const request = http.expectOne(`${environment.apiUrl.adminAiGenerator}/workflows`);
    expect(request.request.method).toBe('GET');
    request.flush({ data: [
      { key: 'chapter', name: 'Chapter', publishedVersion: 4, hasDraft: true, updatedAt: null },
      { key: 'draft-only', name: 'Draft only', publishedVersion: null, hasDraft: true, updatedAt: null },
    ] });

    expect(result).toEqual([{ key: 'chapter', name: 'Chapter', publishedVersion: 4 }]);
  });

  it('loads the published diagram using an encoded workflow key and preserves its version', () => {
    let result: unknown;
    service.diagram('flow/key').subscribe((diagram) => (result = diagram));

    const request = http.expectOne(`${environment.apiUrl.adminAiGenerator}/workflows/flow%2Fkey/published-diagram`);
    expect(request.request.method).toBe('GET');
    request.flush({ data: { key: 'flow/key', name: 'Flow', version: 7, xml: '<definitions />' } });

    expect(result).toEqual({ key: 'flow/key', name: 'Flow', version: 7, xml: '<definitions />' });
  });
});
