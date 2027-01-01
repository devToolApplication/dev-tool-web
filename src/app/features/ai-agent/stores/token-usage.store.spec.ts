import { TestBed } from '@angular/core/testing';
import { Observable, Subject, of, throwError } from 'rxjs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { TokenUsageApiService } from '../api/token-usage-api.service';
import type { TokenUsageReport } from '../models/token-usage.model';
import { TokenUsageStore } from './token-usage.store';

const emptyReport: TokenUsageReport = { days: [], models: [], steps: [], providers: [], modelOptions: [], dataFrom: null };

function setup(report: ReturnType<typeof vi.fn>) {
  TestBed.resetTestingModule();
  TestBed.configureTestingModule({ providers: [TokenUsageStore, { provide: TokenUsageApiService, useValue: { report } }] });
  return TestBed.inject(TokenUsageStore);
}

describe('TokenUsageStore', () => {
  afterEach(() => {
    vi.useRealTimers();
    TestBed.resetTestingModule();
  });

  it('calculates 7-day and 30-day presets using Vietnam calendar days', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2027-01-01T17:00:00.000Z'));
    const report = vi.fn().mockReturnValue(of(emptyReport));
    const store = setup(report);

    store.setRange('7d');
    expect(store.query()).toMatchObject({ from: '2026-12-27', to: '2027-01-02' });
    store.setRange('30d');
    expect(store.query()).toMatchObject({ from: '2026-12-04', to: '2027-01-02' });
  });

  it('uses the selected range, provider, and model in report requests', () => {
    const report = vi.fn().mockReturnValue(of(emptyReport));
    const store = setup(report);

    store.setRange({ from: '2026-12-26', to: '2027-01-01' });
    store.setProvider('claude');
    store.setModel('m2');

    expect(report).toHaveBeenLastCalledWith({ from: '2026-12-26', to: '2027-01-01', provider: 'claude', model: 'm2' });
  });

  it('keeps the newest response and unsubscribes the stale request', () => {
    const responses: Subject<TokenUsageReport>[] = [];
    const subscriptions: Array<{ closed: boolean }> = [];
    const report = vi.fn().mockImplementation(() => new Observable<TokenUsageReport>((subscriber) => {
      responses.push(new Subject<TokenUsageReport>());
      subscriptions.push(subscriber);
      const source = responses[responses.length - 1].subscribe(subscriber);
      return () => source.unsubscribe();
    }));
    const store = setup(report);

    store.load();
    store.load();
    expect(subscriptions[0].closed).toBe(true);
    responses[1].next({ ...emptyReport, dataFrom: 'newest' });
    responses[0].next({ ...emptyReport, dataFrom: 'stale' });

    expect(store.report()?.dataFrom).toBe('newest');
  });

  it('records an API error and clears it when retrying', () => {
    const report = vi.fn()
      .mockReturnValueOnce(throwError(() => ({ error: { errorMessage: 'Service unavailable' } })))
      .mockReturnValueOnce(of(emptyReport));
    const store = setup(report);

    store.load();
    expect(store.error()).toBe('Service unavailable');
    store.load();
    expect(store.error()).toBeNull();
    expect(store.report()).toEqual(emptyReport);
  });

  it('rejects a custom range longer than 90 days without calling the API', () => {
    const report = vi.fn().mockReturnValue(of(emptyReport));
    const store = setup(report);

    store.setRange({ from: '2026-10-03', to: '2027-01-01' });

    expect(report).not.toHaveBeenCalled();
    expect(store.error()).toBeTruthy();
  });
});
