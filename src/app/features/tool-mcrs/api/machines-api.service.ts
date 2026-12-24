import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import type { BaseResponse } from '@core/http/base-response.model';
import { unwrapData } from '@core/http/error-message';
import { Observable, map } from 'rxjs';
import { environment } from '../../../../enviroment/environment';
import type { MachineDto } from '../models/machine.dto';
import { toMachine } from '../models/machine.mapper';
import type { Machine } from '../models/machine.model';

const machinesUrl = () => `${environment.apiUrl.toolMcrsAdminUrl}/machines`;

@Injectable({ providedIn: 'root' })
export class MachinesApiService {
  private readonly http = inject(HttpClient);

  list(): Observable<readonly Machine[]> {
    return this.http.get<BaseResponse<readonly MachineDto[]>>(machinesUrl()).pipe(
      map(unwrapData),
      map((rows) => rows.map(toMachine)),
    );
  }

  stop(id: number): Observable<void> {
    return this.http.post(`${machinesUrl()}/${id}/stop`, {}).pipe(map(() => undefined));
  }

  destroy(id: number): Observable<void> {
    return this.http.delete(`${machinesUrl()}/${id}`).pipe(map(() => undefined));
  }
}
