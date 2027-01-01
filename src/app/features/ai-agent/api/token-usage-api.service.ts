import { Injectable } from '@angular/core';
import type { Observable } from 'rxjs';
import type { TokenUsageQuery, TokenUsageReport } from '../models/token-usage.model';

@Injectable({ providedIn: 'root' })
export class TokenUsageApiService {
  report(_query: TokenUsageQuery): Observable<TokenUsageReport> {
    throw new Error('not implemented');
  }
}
