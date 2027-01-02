import { NO_ERRORS_SCHEMA, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { PermissionService } from '@core/auth/permission.service';
import { throwError, of } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { FlowDiagramApiService } from '../../../../api/flow-diagram-api.service';
import type { TokenUsageReport } from '../../../../models/token-usage.model';
import { TokenUsageStore } from '../../../../stores/token-usage.store';
import { FlowUsageComponent } from './flow-usage.component';

const flows = [
  { key: 'chapter', name: 'Chapter flow', publishedVersion: 4 },
  { key: 'memory', name: 'Memory flow', publishedVersion: 2 },
];
const report: TokenUsageReport = {
  days: [], models: [], providers: [], modelOptions: [], dataFrom: '2026-12-25',
  steps: [
    { flowKey: 'chapter', stepKey: 'qa', stepName: 'QA', calls: 2, reruns: 1, newInput: 54_200_000, cachedInput: 0, output: 0 },
    { flowKey: 'chapter', stepKey: 'write', stepName: 'Write', calls: 4, reruns: 1, newInput: 63_600_000, cachedInput: 0, output: 0 },
    { flowKey: 'chapter', stepKey: 'legacy', stepName: 'Old step', calls: 1, reruns: 0, newInput: 7_000_000, cachedInput: 0, output: 0 },
    { flowKey: 'memory', stepKey: 'terms', stepName: 'Terms', calls: 1, reruns: 0, newInput: 20_000_000, cachedInput: 0, output: 0 },
  ],
};

describe('FlowUsageComponent', () => {
  let fixture: ComponentFixture<FlowUsageComponent>;
  let api: { flows: ReturnType<typeof vi.fn>; diagram: ReturnType<typeof vi.fn> };
  let store: { report: ReturnType<typeof signal<TokenUsageReport | null>> };
  let permission: { has: ReturnType<typeof vi.fn> };

  function create(options: { allowDiagram?: boolean; diagram?: ReturnType<typeof vi.fn> } = {}): void {
    api = {
      flows: vi.fn().mockReturnValue(of(flows)),
      diagram: options.diagram ?? vi.fn().mockReturnValue(of({ key: 'chapter', name: 'Chapter flow', version: 4, xml: '<definitions />' })),
    };
    store = { report: signal<TokenUsageReport | null>(report) };
    permission = { has: vi.fn().mockReturnValue(options.allowDiagram ?? true) };
    TestBed.configureTestingModule({
      declarations: [FlowUsageComponent],
      providers: [
        { provide: FlowDiagramApiService, useValue: api },
        { provide: TokenUsageStore, useValue: store },
        { provide: PermissionService, useValue: permission },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    });
    fixture = TestBed.createComponent(FlowUsageComponent);
    fixture.componentRef.setInput('report', report);
    fixture.detectChanges();
  }

  it('loads published flows, defaults to the most-used flow, and requests its published diagram', () => {
    create();
    fixture.componentInstance.load();

    expect(api.flows).toHaveBeenCalledOnce();
    expect(api.diagram).toHaveBeenCalledWith('chapter');
    expect(fixture.nativeElement.querySelector('app-bpmn-editor')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('app-table')).not.toBeNull();
    expect(fixture.nativeElement.textContent).toContain('Old step');
  });

  it('loads the selected flow published diagram', () => {
    create();

    fixture.componentInstance.selectFlow('memory');

    expect(api.diagram).toHaveBeenCalledWith('memory');
  });

  it('keeps the steps table and explanation when AI_AGENT_READ is missing without requesting the diagram', () => {
    create({ allowDiagram: false });
    fixture.componentInstance.load();

    expect(api.diagram).not.toHaveBeenCalled();
    expect(fixture.nativeElement.querySelector('app-table')).not.toBeNull();
    expect(fixture.nativeElement.textContent).toContain('AI_AGENT_READ');
  });

  it('keeps table data on diagram failure and retries the published diagram', () => {
    const diagram = vi.fn()
        .mockReturnValueOnce(throwError(() => ({ status: 503 })))
        .mockReturnValueOnce(of({ key: 'chapter', name: 'Chapter flow', version: 4, xml: '<definitions />' }));
    create({ diagram });
    fixture.componentInstance.load();

    expect(api.diagram).toHaveBeenCalledWith('chapter');
    expect(fixture.nativeElement.querySelector('app-table')).not.toBeNull();
    expect(fixture.nativeElement.textContent).toContain('503');
    fixture.componentInstance.retryDiagram();
    expect(api.diagram).toHaveBeenCalledTimes(2);
  });

  it('splits the overlay total from its percentage so compact styles can hide the total', () => {
    create({
      diagram: vi.fn().mockReturnValue(
        of({
          key: 'chapter',
          name: 'Chapter flow',
          version: 4,
          xml: '<bpmn:definitions xmlns:bpmn="http://www.omg.org/spec/BPMN/20100524/MODEL" xmlns:dt="urn:devtool:flow"><bpmn:process id="chapter"><bpmn:serviceTask id="qa" dt:aiTask="true" /><bpmn:serviceTask id="write" dt:aiTask="true" /></bpmn:process></bpmn:definitions>',
        }),
      ),
    });
    const total = fixture.nativeElement.querySelector('.app-token-overlay__total') as HTMLElement | null;
    const percentage = fixture.nativeElement.querySelector('.app-token-overlay__percentage') as HTMLElement | null;

    expect(total).not.toBeNull();
    expect(percentage?.textContent).toContain('46%');
    if (total) expect(getComputedStyle(total).display).toBe('none');
  });
});
