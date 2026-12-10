import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

/** Cấu hình HttpClient giả cho spec API service và trả về controller. */
export function setupHttp(): HttpTestingController {
  TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
  return TestBed.inject(HttpTestingController);
}

export const envelope = (data: unknown) => ({ traceId: 't', path: '/', status: 200, data });
