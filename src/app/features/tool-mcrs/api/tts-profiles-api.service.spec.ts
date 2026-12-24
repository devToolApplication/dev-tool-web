import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { environment } from '../../../../enviroment/environment';
import type { Rental } from '../models/rental.model';
import type { TtsProfile } from '../models/tts-profile.model';
import { aTtsProfile } from '../testing/tts-profile.fixtures';
import { TtsProfilesApiService } from './tts-profiles-api.service';

const ADMIN = environment.apiUrl.toolMcrsAdminUrl;
const URL = `${ADMIN}/tts-profiles`;

describe('TtsProfilesApiService', () => {
  let http: HttpTestingController;
  let api: TtsProfilesApiService;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    http = TestBed.inject(HttpTestingController);
    api = TestBed.inject(TtsProfilesApiService);
  });
  afterEach(() => http.verify());

  it('list: bóc envelope', () => {
    let rows: readonly TtsProfile[] = [];
    api.list().subscribe((value) => (rows = value));
    http.expectOne(URL).flush({ data: [aTtsProfile()] });
    expect(rows).toEqual([aTtsProfile()]);
  });

  it('create POST, update PUT theo llmType, remove DELETE', () => {
    api.create(aTtsProfile()).subscribe();
    const created = http.expectOne(URL);
    expect([created.request.method, created.request.body]).toEqual(['POST', aTtsProfile()]);
    created.flush({ data: aTtsProfile() });

    api.update(aTtsProfile()).subscribe();
    const updated = http.expectOne(`${URL}/vieneu-v3`);
    expect(updated.request.method).toBe('PUT');
    updated.flush({ data: aTtsProfile() });

    api.remove('vieneu-v3').subscribe();
    const removed = http.expectOne(`${URL}/vieneu-v3`);
    expect(removed.request.method).toBe('DELETE');
    removed.flush({ data: null });
  });

  it('rentals: lượt thuê đang lưu ở tool-mcrs', () => {
    let rows: readonly Rental[] = [];
    api.rentals().subscribe((value) => (rows = value));
    const rental = { id: 'r1', llmType: 'vieneu-v3', status: 'READY', instanceId: 7, reason: null, createdAt: '2026-12-24T00:00:00Z', readyAt: null };
    http.expectOne(`${ADMIN}/rentals`).flush({ data: [rental] });
    expect(rows).toEqual([rental]);
  });
});
