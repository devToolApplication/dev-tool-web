import { Injectable } from '@angular/core';
import type { Observable } from 'rxjs';
import type { FlowOption, PublishedFlowDiagram } from '../models/token-usage.model';

@Injectable({ providedIn: 'root' })
export class FlowDiagramApiService {
  flows(): Observable<readonly FlowOption[]> {
    throw new Error('not implemented');
  }

  diagram(_key: string): Observable<PublishedFlowDiagram> {
    throw new Error('not implemented');
  }
}
