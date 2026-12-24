import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { environment } from '../../../../enviroment/environment';
import type { Machine } from '../models/machine.model';
import { MachinesApiService } from './machines-api.service';

const URL = `${environment.apiUrl.toolMcrsAdminUrl}/machines`;

describe('MachinesApiService', () => {
  let http: HttpTestingController;
  let api: MachinesApiService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    api = TestBed.inject(MachinesApiService);
  });
  afterEach(() => http.verify());

  it('list: đổi startedAt sang Date', () => {
    let rows: readonly Machine[] = [];
    api.list().subscribe((value) => (rows = value));
    http.expectOne(URL).flush({
      data: [
        {
          id: 7,
          label: null,
          gpuName: 'RTX 4090',
          gpuCount: 1,
          pricePerHour: 0.4,
          status: 'RUNNING',
          rawStatus: 'running',
          startedAt: '2026-12-24T00:00:00.000Z',
        },
      ],
    });
    expect(rows[0]?.startedAt).toEqual(new Date('2026-12-24T00:00:00.000Z'));
  });

  it('stop và destroy gọi đúng method, URL', () => {
    api.stop(7).subscribe();
    api.destroy(8).subscribe();
    expect(http.expectOne(`${URL}/7/stop`).request.method).toBe('POST');
    expect(http.expectOne(`${URL}/8`).request.method).toBe('DELETE');
  });
});
