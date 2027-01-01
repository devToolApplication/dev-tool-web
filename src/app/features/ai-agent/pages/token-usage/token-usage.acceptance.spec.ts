import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { BreakpointObserver } from '@angular/cdk/layout';
import { describe, expect, it, vi } from 'vitest';
import { of } from 'rxjs';
import { I18nService } from '@core/i18n/i18n.service';
import { PermissionService } from '@core/auth/permission.service';
import { ViewportService } from '@core/browser/viewport.service';
import { provideSharedTesting } from '@shared/testing/shared-test.providers';
import { AiAgentModule } from '../../ai-agent.module';
import { FlowDiagramApiService } from '../../api/flow-diagram-api.service';
import type { TokenUsageQuery, TokenUsageReport } from '../../models/token-usage.model';
import { TokenUsageStore } from '../../stores/token-usage.store';
import { FlowUsageComponent } from './panels/flow-usage/flow-usage.component';
import { ModelUsageComponent } from './panels/model-usage/model-usage.component';
import { TokenUsagePage } from './token-usage.page';
import { formatCompactTokens } from '../../models/token-usage.format';
import { formatMonthDay } from '@shared/utils/date-time';

const flowXml =
  '<bpmn:definitions xmlns:bpmn="http://www.omg.org/spec/BPMN/20100524/MODEL" xmlns:dt="urn:devtool:flow"><bpmn:process id="chapter"><bpmn:serviceTask id="qa" name="Review title" dt:aiTask="true"/><bpmn:serviceTask id="title" name="Named but not run" dt:aiTask="true"/></bpmn:process></bpmn:definitions>';

const report: TokenUsageReport = {
  days: [
    { date: '2027-01-01', tasks: 1234, newInput: 1_234_567, cachedInput: 234_000, output: 12_345 },
  ],
  models: [
    { model: 'model-large', provider: 'provider-a', tasks: 1234, newInput: 1_234_567, cachedInput: 234_000, output: 12_345 },
  ],
  steps: [
    { flowKey: 'chapter', stepKey: 'qa', stepName: 'Review title', calls: 1234, reruns: 12, newInput: 1_234_567, cachedInput: 234_000, output: 12_345 },
  ],
  providers: ['provider-a'],
  modelOptions: ['model-large'],
  dataFrom: '2026-12-25',
};

const translations: Record<string, string> = {
  'aiAgent.tokenUsage.provider': 'Provider',
  'aiAgent.tokenUsage.allProviders': 'Provider: All',
  'aiAgent.tokenUsage.model': 'Model',
  'aiAgent.tokenUsage.allModels': 'Model: All',
  'aiAgent.tokenUsage.tasks': 'Tasks',
  'aiAgent.tokenUsage.taskUnit': 'Tasks',
  'aiAgent.tokenUsage.invalidRange': 'Choose a valid date range of up to 90 days.',
};

function compact(value: number): string {
  return new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 2 }).format(value);
}

function configureTestBed(store: unknown): void {
  TestBed.configureTestingModule({
    imports: [AiAgentModule],
    providers: [
      ...provideSharedTesting(),
      { provide: TokenUsageStore, useValue: store },
      { provide: I18nService, useValue: {
        language: () => 'en-US',
        t: (key: string) => translations[key] ?? key,
      } },
      { provide: PermissionService, useValue: { has: () => true } },
      { provide: ViewportService, useValue: { isTabletUp: () => true } },
      {
        provide: BreakpointObserver,
        useValue: {
          observe: () => of({ matches: true, breakpoints: {
            '(min-width: 768px)': true,
            '(min-width: 1024px)': true,
            '(min-width: 1280px)': true,
          } }),
        },
      },
      {
        provide: FlowDiagramApiService,
        useValue: {
          flows: () => of([{ key: 'chapter', name: 'Chapter', publishedVersion: 1 }]),
          diagram: () => of({ key: 'chapter', name: 'Chapter', version: 1, xml: flowXml }),
        },
      },
    ],
  });
}

describe('token usage screen acceptance rendering', () => {
  it('renders step calls, reruns, totals, and the published node name in the real table', () => {
    configureTestBed({ report: signal(report) });
    const fixture: ComponentFixture<FlowUsageComponent> = TestBed.createComponent(FlowUsageComponent);
    fixture.componentRef.setInput('report', report);
    fixture.detectChanges();

    const table = fixture.nativeElement.querySelector('.flow-usage__table-wrap app-table') as HTMLElement;
    const cells = [...table.querySelectorAll('.tbl__row .tbl__cell')]
      .slice(0, 6)
      .map((cell) => (cell.textContent as string).trim());
    expect(cells).toEqual([
      'Review title',
      '1,234',
      '12',
      compact(1200),
      compact(1_480_912),
      '100%',
    ]);
  });

  it('uses the BPMN name instead of the id for a step that has not run', () => {
    configureTestBed({ report: signal(report) });
    const fixture: ComponentFixture<FlowUsageComponent> = TestBed.createComponent(FlowUsageComponent);
    fixture.componentRef.setInput('report', report);
    fixture.detectChanges();

    const rows = [...fixture.nativeElement.querySelectorAll('.flow-usage__table-wrap .tbl__row')];
    expect(rows[1]?.querySelector('.tbl__cell')?.textContent?.trim()).toBe('Named but not run');
  });

  it('formats daily values fully with locale separators', () => {
    const store = {
      report: signal<TokenUsageReport | null>(report),
      loading: signal(false),
      error: signal<string | null>(null),
      query: signal<TokenUsageQuery>({ from: '2026-12-26', to: '2027-01-01' }),
      load: vi.fn(),
      setRange: vi.fn(),
      setProvider: vi.fn(),
      setModel: vi.fn(),
    };
    configureTestBed(store);
    const fixture: ComponentFixture<TokenUsagePage> = TestBed.createComponent(TokenUsagePage);
    fixture.detectChanges();

    const dayTable = [...fixture.nativeElement.querySelectorAll('app-table')].at(-1) as HTMLElement;
    const cells = [...dayTable.querySelectorAll('.tbl__row .tbl__cell')]
      .map((cell) => (cell.textContent as string).trim());
    expect(cells).toEqual(['2027-01-01', '1,234', '1,234,567', '234,000', '12,345', '1,480,912']);
    expect(fixture.nativeElement.querySelector('.app-bar-chart__label')?.textContent?.trim()).toBe('1/1');
  });

  it('uses compact locale formatting for summary, chart, and model totals', () => {
    const store = {
      report: signal<TokenUsageReport | null>(report),
      loading: signal(false),
      error: signal<string | null>(null),
      query: signal<TokenUsageQuery>({ from: '2026-12-26', to: '2027-01-01' }),
      load: vi.fn(),
      setRange: vi.fn(),
      setProvider: vi.fn(),
      setModel: vi.fn(),
    };
    configureTestBed(store);
    const fixture: ComponentFixture<TokenUsagePage> = TestBed.createComponent(TokenUsagePage);
    fixture.detectChanges();

    const rendered = [
      fixture.nativeElement.querySelector('.token-summary__total .token-summary__value')?.textContent?.trim(),
      fixture.nativeElement.querySelector('.app-bar-chart__value')?.textContent?.trim(),
      fixture.nativeElement.querySelector('.model-usage__total')?.textContent?.trim(),
    ];
    expect(rendered).toEqual(Array(3).fill(compact(1_480_912)));
    expect(fixture.nativeElement.querySelector('.model-usage__item small')?.textContent?.trim()).toBe(
      '1,234 Tasks',
    );
  });

  it('renders model task counts with the translated count unit', () => {
    configureTestBed({});
    const fixture = TestBed.createComponent(ModelUsageComponent);
    fixture.componentRef.setInput('models', [
      { model: 'model-large', provider: 'provider-a', tasks: 260, newInput: 0, cachedInput: 0, output: 0 },
    ]);
    translations['aiAgent.tokenUsage.taskUnit'] = 'task';
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.model-usage__item small')?.textContent?.trim()).toBe('260 task');
    translations['aiAgent.tokenUsage.taskUnit'] = 'Tasks';
  });

  it('shows translated all-values in provider and model controls', () => {
    const store = {
      report: signal<TokenUsageReport | null>(report),
      loading: signal(false),
      error: signal<string | null>(null),
      query: signal<TokenUsageQuery>({ from: '2026-12-26', to: '2027-01-01' }),
      load: vi.fn(),
      setRange: vi.fn(),
      setProvider: vi.fn(),
      setModel: vi.fn(),
    };
    configureTestBed(store);
    const fixture: ComponentFixture<TokenUsagePage> = TestBed.createComponent(TokenUsagePage);
    fixture.detectChanges();

    const selects = [...fixture.nativeElement.querySelectorAll('.filter-panel app-select button')] as HTMLButtonElement[];
    expect(selects[0]?.getAttribute('aria-label')).toBe('Provider: All');
    expect(selects[0]?.textContent?.trim()).toBe('Provider: All');
    expect(selects[1]?.getAttribute('aria-label')).toBe('Model: All');
    expect(selects[1]?.textContent?.trim()).toBe('Model: All');
  });

  it('renders the localized range alert instead of its translation key', () => {
    const store = {
      report: signal<TokenUsageReport | null>(null),
      loading: signal(false),
      error: signal<string | null>(null),
      query: signal<TokenUsageQuery>({ from: '2026-12-26', to: '2027-01-01' }),
      load: vi.fn(),
      setRange: vi.fn(),
      setProvider: vi.fn(),
      setModel: vi.fn(),
    };
    configureTestBed(store);
    const fixture: ComponentFixture<TokenUsagePage> = TestBed.createComponent(TokenUsagePage);
    fixture.componentInstance.onRangeChange({ from: '2026-10-03', to: '2027-01-01' });
    fixture.detectChanges();

    const expected = translations['aiAgent.tokenUsage.invalidRange'];
    expect(fixture.nativeElement.querySelector('.token-usage__range-error')?.textContent?.trim()).toBe(expected);
    expect(fixture.nativeElement.textContent).not.toContain('aiAgent.tokenUsage.invalidRange');
  });

  it('renders the localized date-picker error message', () => {
    const store = {
      report: signal<TokenUsageReport | null>(null),
      loading: signal(false),
      error: signal<string | null>(null),
      query: signal<TokenUsageQuery>({ from: '2026-12-26', to: '2027-01-01' }),
      load: vi.fn(),
      setRange: vi.fn(),
      setProvider: vi.fn(),
      setModel: vi.fn(),
    };
    configureTestBed(store);
    const fixture: ComponentFixture<TokenUsagePage> = TestBed.createComponent(TokenUsagePage);
    fixture.componentInstance.onRangeChange({ from: '2026-10-03', to: '2027-01-01' });
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.app-field--range small')?.textContent?.trim()).toBe(
      translations['aiAgent.tokenUsage.invalidRange'],
    );
  });

  it('uses the approved compact units in Vietnamese and English', () => {
    expect([
      formatCompactTokens(2_530_000_000, 'vi'),
      formatCompactTokens(45_500_000, 'vi'),
      formatCompactTokens(115_000, 'vi'),
      formatCompactTokens(2_530_000_000, 'en'),
      formatCompactTokens(45_500_000, 'en'),
      formatCompactTokens(115_000, 'en'),
    ]).toEqual(['2,53 tỷ', '45,5 tr', '115 N', '2.53B', '45.5M', '115K']);
    expect([formatMonthDay('2027-12-05', 'vi'), formatMonthDay('2027-12-05', 'en')]).toEqual([
      '5/12',
      '12/5',
    ]);
  });
});
