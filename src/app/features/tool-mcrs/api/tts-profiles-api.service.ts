import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import type { BaseResponse } from '@core/http/base-response.model';
import { unwrapData } from '@core/http/error-message';
import { Observable, map } from 'rxjs';
import { environment } from '../../../../enviroment/environment';
import type { Rental } from '../models/rental.model';
import type { TtsProfile } from '../models/tts-profile.model';

const adminUrl = () => environment.apiUrl.toolMcrsAdminUrl;
const profilesUrl = () => `${adminUrl()}/tts-profiles`;
const profileUrl = (llmType: string) => `${profilesUrl()}/${encodeURIComponent(llmType)}`;

@Injectable({ providedIn: 'root' })
export class TtsProfilesApiService {
  private readonly http = inject(HttpClient);

  list(): Observable<readonly TtsProfile[]> {
    return this.http.get<BaseResponse<readonly TtsProfile[]>>(profilesUrl()).pipe(map(unwrapData));
  }

  create(profile: TtsProfile): Observable<void> {
    return this.http.post(profilesUrl(), profile).pipe(map(() => undefined));
  }

  update(profile: TtsProfile): Observable<void> {
    return this.http.put(profileUrl(profile.llmType), profile).pipe(map(() => undefined));
  }

  remove(llmType: string): Observable<void> {
    return this.http.delete(profileUrl(llmType)).pipe(map(() => undefined));
  }

  rentals(): Observable<readonly Rental[]> {
    return this.http.get<BaseResponse<readonly Rental[]>>(`${adminUrl()}/rentals`).pipe(map(unwrapData));
  }
}
