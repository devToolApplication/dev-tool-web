import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import type { BaseResponse } from '@core/http/base-response.model';
import { unwrapData } from '@core/http/error-message';
import { Observable, map } from 'rxjs';
import { environment } from '../../../../enviroment/environment';
import type {
  AudioSettings,
  CancelAudioResult,
  ChapterAudio,
  QueueAudioResult,
  VoiceProfile,
} from '../models/audio.model';

const baseUrl = () => environment.apiUrl.novelTranslateUrl;
const novelUrl = (novelId: string) => `${baseUrl()}/novels/${encodeURIComponent(novelId)}`;

@Injectable({ providedIn: 'root' })
export class AudioApiService {
  private readonly http = inject(HttpClient);

  profiles(): Observable<readonly VoiceProfile[]> {
    return this.http.get<BaseResponse<readonly VoiceProfile[]>>(`${baseUrl()}/tts-profiles`).pipe(map(unwrapData));
  }

  settings(novelId: string): Observable<AudioSettings | null> {
    return this.http
      .get<BaseResponse<{ settings?: AudioSettings }>>(`${novelUrl(novelId)}/audio-settings`)
      .pipe(
        map(unwrapData),
        // BE bỏ trường null khỏi JSON.
        map(({ settings }) =>
          settings
            ? { ...settings, dialogueVoice: settings.dialogueVoice ?? null, characterVoices: settings.characterVoices ?? {} }
            : null,
        ),
      );
  }

  saveSettings(novelId: string, settings: AudioSettings): Observable<void> {
    return this.http.put(`${novelUrl(novelId)}/audio-settings`, settings).pipe(map(() => undefined));
  }

  list(novelId: string): Observable<readonly ChapterAudio[]> {
    return this.http.get<BaseResponse<{ items: readonly ChapterAudio[] }>>(`${novelUrl(novelId)}/audio`).pipe(
      map(unwrapData),
      map((data) => data.items),
    );
  }

  queue(novelId: string, chapterIds: readonly string[]): Observable<QueueAudioResult> {
    return this.http
      .post<BaseResponse<QueueAudioResult>>(`${novelUrl(novelId)}/audio`, { chapterIds })
      .pipe(map(unwrapData));
  }

  cancel(novelId: string, chapterIds: readonly string[]): Observable<CancelAudioResult> {
    return this.http
      .post<BaseResponse<CancelAudioResult>>(`${novelUrl(novelId)}/audio/cancel`, { chapterIds })
      .pipe(map(unwrapData));
  }

  /** File cần đăng nhập nên không gắn thẳng URL vào thẻ audio: tải về rồi phát từ object URL. */
  download(fileId: string): Observable<Blob> {
    return this.http.get(`${environment.apiUrl.fileServiceUrl}/download/${encodeURIComponent(fileId)}`, {
      responseType: 'blob',
    });
  }
}
