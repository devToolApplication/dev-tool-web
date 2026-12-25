import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Observable } from 'rxjs';
import { afterEach, describe, expect, it } from 'vitest';
import { StyleGuideApiService } from './style-guide-api.service';

type StyleItemApiMethod = 'add' | 'edit' | 'remove' | 'addChange' | 'removeChange';

function callItemMethod<T>(
  api: StyleGuideApiService,
  method: StyleItemApiMethod,
  args: unknown[],
): Observable<T> {
  const action = Reflect.get(api, method);
  expect(action, `StyleGuideApiService.${method} must exist`).toBeTypeOf('function');
  return Reflect.apply(action as (...values: unknown[]) => Observable<T>, api, args);
}

function setup() {
  TestBed.resetTestingModule();
  TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
  return {
    api: TestBed.inject(StyleGuideApiService),
    http: TestBed.inject(HttpTestingController),
  };
}

describe('StyleGuideApiService', () => {
  afterEach(() => TestBed.inject(HttpTestingController).verify());

  it('gets free-form items from the style guide response', () => {
    const { api, http } = setup();
    const items = [
      {
        id: 's1',
        name: 'Thông báo trò chơi',
        changes: [{ id: 'c1', fromChapter: 500, content: 'Ngắn gọn, rõ luật chơi.', by: 'AI' }],
      },
    ];
    let result: unknown;
    api.get('n 1').subscribe((value) => (result = value));

    const request = http.expectOne((r) => r.url.endsWith('/novels/n%201/style-guide'));
    expect(request.request.method).toBe('GET');
    request.flush({ data: { items, guide: 'Hướng dẫn chung.' } });
    expect(result).toEqual(items);
  });

  it('adds an item at the items endpoint', () => {
    const { api, http } = setup();
    callItemMethod(api, 'add', [
      'n 1',
      { name: 'Thuật ngữ game', content: 'Dùng từ quen thuộc.' },
    ]).subscribe();

    const request = http.expectOne((r) => r.url.endsWith('/novels/n%201/style-guide/items'));
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({
      name: 'Thuật ngữ game',
      content: 'Dùng từ quen thuộc.',
    });
    request.flush({ data: {} });
  });

  it('edits an item by id', () => {
    const { api, http } = setup();
    callItemMethod(api, 'edit', [
      'n 1',
      's1',
      { name: 'Thuật ngữ game', content: 'Dùng từ quen thuộc.' },
    ]).subscribe();

    const request = http.expectOne((r) => r.url.endsWith('/novels/n%201/style-guide/items/s1'));
    expect(request.request.method).toBe('PUT');
    expect(request.request.body).toEqual({
      name: 'Thuật ngữ game',
      content: 'Dùng từ quen thuộc.',
    });
    request.flush({ data: {} });
  });

  it('removes an item by id', () => {
    const { api, http } = setup();
    callItemMethod(api, 'remove', ['n 1', 's1']).subscribe();

    const request = http.expectOne((r) => r.url.endsWith('/novels/n%201/style-guide/items/s1'));
    expect(request.request.method).toBe('DELETE');
    request.flush({ data: {} });
  });

  it('adds a chapter change to an item', () => {
    const { api, http } = setup();
    callItemMethod(api, 'addChange', [
      'n 1',
      's1',
      { fromChapter: 500, content: 'Dùng cách gọi mới.' },
    ]).subscribe();

    const request = http.expectOne((r) =>
      r.url.endsWith('/novels/n%201/style-guide/items/s1/changes'),
    );
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({ fromChapter: 500, content: 'Dùng cách gọi mới.' });
    request.flush({ data: {} });
  });

  it('removes a chapter change by id', () => {
    const { api, http } = setup();
    callItemMethod(api, 'removeChange', ['n 1', 's1', 'c1']).subscribe();

    const request = http.expectOne((r) =>
      r.url.endsWith('/novels/n%201/style-guide/items/s1/changes/c1'),
    );
    expect(request.request.method).toBe('DELETE');
    request.flush({ data: {} });
  });
});
