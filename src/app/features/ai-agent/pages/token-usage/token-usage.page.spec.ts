import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { describe, expect, it, vi } from 'vitest';
import { I18nService } from '@core/i18n/i18n.service';
import { provideSharedTesting } from '@shared/testing/shared-test.providers';
import { AiAgentModule } from '../../ai-agent.module';
import type { TokenUsageQuery, TokenUsageReport } from '../../models/token-usage.model';
import { TokenUsageStore } from '../../stores/token-usage.store';
import { TokenUsagePage } from './token-usage.page';

const emptyReport: TokenUsageReport = { days: [], models: [], steps: [], providers: [], modelOptions: [], dataFrom: '2026-12-25' };
const zeroUsageReport = (dataFrom: string | null): TokenUsageReport => ({
  days: [
    '2026-12-19',
    '2026-12-20',
    '2026-12-21',
    '2026-12-22',
    '2026-12-23',
    '2026-12-24',
    '2026-12-25',
  ].map((date) => ({ date, tasks: 0, newInput: 0, cachedInput: 0, output: 0 })),
  models: [], steps: [], providers: ['codex'], modelOptions: ['m1'], dataFrom,
});
const populatedReport: TokenUsageReport = {
  days: [
    { date: '2027-01-01', tasks: 2, newInput: 55, cachedInput: 15, output: 7 },
    { date: '2026-12-31', tasks: 1, newInput: 70, cachedInput: 30, output: 20 },
  ],
  models: [
    { model: 'm1', provider: 'codex', tasks: 2, newInput: 70, cachedInput: 30, output: 20 },
    { model: 'm2', provider: 'claude', tasks: 1, newInput: 55, cachedInput: 15, output: 7 },
  ],
  steps: [], providers: ['codex', 'claude'], modelOptions: ['m1', 'm2'], dataFrom: '2026-12-25',
};

describe('TokenUsagePage', () => {
  let fixture: ComponentFixture<TokenUsagePage>;
  let store: {
    report: ReturnType<typeof signal<TokenUsageReport | null>>;
    loading: ReturnType<typeof signal<boolean>>;
    error: ReturnType<typeof signal<string | null>>;
    query: ReturnType<typeof signal<TokenUsageQuery>>;
    load: ReturnType<typeof vi.fn>;
    setRange: ReturnType<typeof vi.fn>;
    setProvider: ReturnType<typeof vi.fn>;
    setModel: ReturnType<typeof vi.fn>;
  };

  beforeEach(() => {
    store = {
      report: signal<TokenUsageReport | null>(null),
      loading: signal(false),
      error: signal<string | null>(null),
      query: signal<TokenUsageQuery>({ from: '2026-12-26', to: '2027-01-01' }),
      load: vi.fn(), setRange: vi.fn(), setProvider: vi.fn(), setModel: vi.fn(),
    };
    TestBed.configureTestingModule({
      imports: [AiAgentModule],
      providers: [
        ...provideSharedTesting(),
        { provide: TokenUsageStore, useValue: store },
        {
          provide: I18nService,
          useValue: { language: () => 'en', t: (key: unknown) => String(key ?? '') },
        },
      ],
    });
    fixture = TestBed.createComponent(TokenUsagePage);
  });

  it('shows loading skeleton, an error with retry, and empty data source in their states', () => {
    store.loading.set(true);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('app-loading-skeleton')).not.toBeNull();

    store.loading.set(false);
    store.error.set('Service unavailable');
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Service unavailable');
    const retry = fixture.nativeElement.querySelector('button[aria-label*="retry" i]') as HTMLButtonElement | null;
    expect(retry).not.toBeNull();
    retry?.click();
    expect(store.load).toHaveBeenCalled();

    store.error.set(null);
    store.report.set(emptyReport);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('2026-12-25');
  });

  it('renders four totals, chart, model breakdown, and newest day first when populated', () => {
    const today = new Date(Date.now() + 7 * 60 * 60 * 1000).toISOString().slice(0, 10);
    store.query.update((query) => ({ ...query, to: today }));
    store.report.set(populatedReport);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelectorAll('app-card')).toHaveLength(4);
    expect(fixture.nativeElement.querySelector('app-bar-chart')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('ai-model-usage')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('app-table')).not.toBeNull();
    const dayText = fixture.nativeElement.textContent as string;
    expect(dayText.indexOf('2027-01-01')).toBeLessThan(dayText.indexOf('2026-12-31'));
  });

  it.each([
    { dataFrom: '2026-12-25', emptyText: '2026-12-25' },
    { dataFrom: null, emptyText: 'aiAgent.tokenUsage.emptyDescriptionUnknown' },
  ])(
    'shows the empty state and keeps filters usable when dataFrom is $dataFrom',
    ({ dataFrom, emptyText }) => {
      store.report.set(zeroUsageReport(dataFrom));
      fixture.detectChanges();

      const root = fixture.nativeElement as HTMLElement;
      const toolbar = root.querySelector('app-page-shell .page-shell__toolbar');
      expect(root.querySelector('app-page-shell .page-shell__content > app-empty-state')).not.toBeNull();
      expect(root.textContent).toContain(emptyText);
      expect(root.querySelector('ai-token-summary')).toBeNull();
      expect(root.querySelector('app-bar-chart')).toBeNull();

      const csvButton = root.querySelector(
        '.token-usage__actions app-button button',
      ) as HTMLButtonElement | null;
      expect(csvButton).not.toBeNull();
      expect(csvButton?.disabled).toBe(true);

      expect(toolbar).not.toBeNull();
      expect(toolbar?.querySelectorAll('app-select-button button')).toHaveLength(3);
      expect(toolbar?.querySelectorAll('app-filter-panel app-select button')).toHaveLength(2);
      expect(toolbar?.querySelectorAll('app-date-picker input[type="date"]')).toHaveLength(2);
      const controls = toolbar?.querySelectorAll('button, input') ?? [];
      expect(
        Array.from(controls).every(
          (control) => !(control as HTMLButtonElement | HTMLInputElement).disabled,
        ),
      ).toBe(true);
    },
  );

  it('forwards range and filter changes, refresh, and rejects a 91-day range before loading', () => {
    fixture.componentInstance.onRangeChange('7d');
    fixture.componentInstance.onProviderChange('codex');
    fixture.componentInstance.onModelChange('m1');
    fixture.componentInstance.onRefresh();
    expect(store.setRange).toHaveBeenCalledWith('7d');
    expect(store.setProvider).toHaveBeenCalledWith('codex');
    expect(store.setModel).toHaveBeenCalledWith('m1');
    expect(store.load).toHaveBeenCalledOnce();

    fixture.componentInstance.onRangeChange({ from: '2026-10-03', to: '2027-01-01' });
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[aria-invalid="true"]')).not.toBeNull();
    expect(store.load).toHaveBeenCalledOnce();
  });

  it('downloads the daily rows with the agreed filename', () => {
    const createObjectUrl = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:token-usage');
    let downloadName = '';
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      downloadName = this.download;
    });

    fixture.componentInstance.downloadCsv();

    expect(createObjectUrl).toHaveBeenCalledOnce();
    expect(downloadName).toBe('token-usage_2026-12-26_2027-01-01.csv');
    click.mockRestore();
    createObjectUrl.mockRestore();
  });
});
