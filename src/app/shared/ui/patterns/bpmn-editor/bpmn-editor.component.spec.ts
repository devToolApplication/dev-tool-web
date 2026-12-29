import { ApplicationRef } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { I18nService } from '@core/i18n/i18n.service';
import { BpmnEditorComponent } from './bpmn-editor.component';
import { BPMN_ADAPTER_FACTORY } from './bpmn-editor.adapter';
import type { BpmnEditorAdapter } from './bpmn-editor.adapter';
import type { BpmnEditorEvents, BpmnEditorOptions } from './bpmn-editor.adapter';
import type { BpmnPanelContext } from './bpmn-editor.models';
import { EMPTY_BPMN_PANEL } from './bpmn-editor.models';

type AdapterDouble = BpmnEditorAdapter & {
  readonly exportXml: ReturnType<typeof vi.fn<() => Promise<string>>>;
  readonly refreshLabels: ReturnType<typeof vi.fn<() => void>>;
  readonly setMarkers: ReturnType<typeof vi.fn<(ids: readonly string[]) => void>>;
};

function createAdapter(
  importResult: Promise<unknown> = Promise.resolve({ nodes: [], edges: [] }),
): AdapterDouble {
  return {
    importXml: vi.fn(() => importResult),
    exportXml: vi.fn<() => Promise<string>>(async () => '<definitions id="edited" />'),
    setBlock: vi.fn(),
    updateNode: vi.fn(),
    updateEdge: vi.fn(),
    reconnect: vi.fn(() => true),
    startCreate: vi.fn(),
    select: vi.fn(),
    remove: vi.fn(),
    undo: vi.fn(),
    zoom: vi.fn(),
    setMarkers: vi.fn<(ids: readonly string[]) => void>(),
    refreshLabels: vi.fn<() => void>(),
    destroy: vi.fn(),
  } as unknown as AdapterDouble;
}

function setup(factory: ReturnType<typeof vi.fn>) {
  TestBed.resetTestingModule();
  TestBed.configureTestingModule({
    declarations: [BpmnEditorComponent],
    providers: [{ provide: BPMN_ADAPTER_FACTORY, useValue: factory }],
  });
  const fixture = TestBed.createComponent(BpmnEditorComponent);
  fixture.componentRef.setInput('xml', '<definitions />');
  return fixture;
}

async function render(fixture: ReturnType<typeof setup>): Promise<void> {
  fixture.detectChanges();
  TestBed.inject(ApplicationRef).tick();
  fixture.detectChanges();
  await fixture.whenStable();
}

describe('BpmnEditorComponent', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => {
    TestBed.inject(I18nService).setLanguage('vi');
    localStorage.clear();
    TestBed.resetTestingModule();
  });

  it('emits loaded after the initial XML import completes', async () => {
    const adapter = createAdapter();
    const factory = vi.fn(async () => adapter);
    const fixture = setup(factory);
    const loaded = vi.fn();
    fixture.componentInstance.loaded.subscribe(loaded);
    await render(fixture);
    expect(adapter.importXml).toHaveBeenCalledWith('<definitions />');
    expect(loaded).toHaveBeenCalledWith({ nodes: [], edges: [] });
    fixture.destroy();
  });

  it('passes panel context into the adapter and forwards prompt and block events', async () => {
    const adapter = createAdapter();
    const panel: BpmnPanelContext = {
      ...EMPTY_BPMN_PANEL,
      labels: { ...EMPTY_BPMN_PANEL.labels, ai: 'AI' },
    };
    let adapterOptions: BpmnEditorOptions | undefined;
    let adapterEvents: BpmnEditorEvents | undefined;
    const factory = vi.fn(async (_host: HTMLElement, options: BpmnEditorOptions, events: BpmnEditorEvents) => {
      adapterOptions = options;
      adapterEvents = events;
      return adapter;
    });
    const fixture = setup(factory);
    fixture.componentRef.setInput('panel', panel);
    const requested = vi.fn();
    const chosen = vi.fn();
    fixture.componentInstance.promptRequested.subscribe(requested);
    fixture.componentInstance.blockChosen.subscribe(chosen);
    await render(fixture);

    expect(adapterOptions?.panel).toBe(panel);
    adapterEvents?.promptRequested?.({ nodeId: 'task-1', promptKey: 'draft' });
    adapterEvents?.blockChosen?.('writer');
    expect(requested).toHaveBeenCalledWith({ nodeId: 'task-1', promptKey: 'draft' });
    expect(chosen).toHaveBeenCalledWith('writer');
    fixture.destroy();
  });

  it('emits failed on import error, suppresses loaded, and rejects exportXml', async () => {
    const failure = new Error('Invalid BPMN');
    const adapter = createAdapter(
      Promise.resolve().then(() => {
        throw failure;
      }),
    );
    const factory = vi.fn(async () => adapter);
    const fixture = setup(factory);
    const loaded = vi.fn();
    const failed = vi.fn();
    fixture.componentInstance.loaded.subscribe(loaded);
    fixture.componentInstance.failed.subscribe(failed);
    await render(fixture);
    expect(failed).toHaveBeenCalledOnce();
    expect(loaded).not.toHaveBeenCalled();
    await expect(fixture.componentInstance.exportXml()).rejects.toThrow('Invalid BPMN');
    fixture.destroy();
  });

  it('does not import an empty XML value and imports the next non-empty value', async () => {
    const adapter = createAdapter();
    const fixture = setup(vi.fn(async () => adapter));
    fixture.componentRef.setInput('xml', '');
    const loaded = vi.fn();
    const failed = vi.fn();
    fixture.componentInstance.loaded.subscribe(loaded);
    fixture.componentInstance.failed.subscribe(failed);
    await render(fixture);
    expect(adapter.importXml).not.toHaveBeenCalled();
    expect(loaded).not.toHaveBeenCalled();
    expect(failed).not.toHaveBeenCalled();

    fixture.componentRef.setInput('xml', '<definitions />');
    await render(fixture);
    expect(adapter.importXml).toHaveBeenCalledOnce();
    expect(adapter.importXml).toHaveBeenCalledWith('<definitions />');
    expect(loaded).toHaveBeenCalledOnce();
    fixture.destroy();
  });

  it('re-imports the previous non-empty XML after the input is cleared', async () => {
    const adapter = createAdapter();
    const fixture = setup(vi.fn(async () => adapter));
    await render(fixture);
    expect(adapter.importXml).toHaveBeenCalledTimes(1);

    fixture.componentRef.setInput('xml', '');
    await render(fixture);
    expect(adapter.importXml).toHaveBeenCalledTimes(1);

    fixture.componentRef.setInput('xml', '<definitions />');
    await render(fixture);
    expect(adapter.importXml).toHaveBeenCalledTimes(2);
    fixture.destroy();
  });

  it('does not emit failed when marker setup throws', async () => {
    const adapter = createAdapter();
    adapter.setMarkers.mockImplementation(() => {
      throw new Error('Unknown element');
    });
    const fixture = setup(vi.fn(async () => adapter));
    const failed = vi.fn();
    fixture.componentInstance.failed.subscribe(failed);
    await render(fixture);
    expect(failed).not.toHaveBeenCalled();
    fixture.destroy();
  });

  it('refreshes labels when the application language changes', async () => {
    const adapter = createAdapter();
    const fixture = setup(vi.fn(async () => adapter));
    await render(fixture);
    adapter.refreshLabels.mockClear();
    TestBed.inject(I18nService).setLanguage('en');
    fixture.detectChanges();
    await fixture.whenStable();
    expect(adapter.refreshLabels).toHaveBeenCalledOnce();
    fixture.destroy();
  });

  it('does not emit failed when label refresh throws', async () => {
    const adapter = createAdapter();
    const fixture = setup(vi.fn(async () => adapter));
    const failed = vi.fn();
    fixture.componentInstance.failed.subscribe(failed);
    await render(fixture);
    adapter.refreshLabels.mockImplementation(() => {
      throw new Error('Label refresh failed');
    });
    TestBed.inject(I18nService).setLanguage('en');
    await render(fixture);
    expect(failed).not.toHaveBeenCalled();
    fixture.destroy();
  });

  it('recreates the adapter on readOnly change, preserving edited XML without another loaded event', async () => {
    const first = createAdapter();
    const second = createAdapter();
    first.exportXml.mockResolvedValue('<definitions id="edited" />');
    const factory = vi.fn().mockResolvedValueOnce(first).mockResolvedValueOnce(second);
    const fixture = setup(factory);
    const loaded = vi.fn();
    fixture.componentInstance.loaded.subscribe(loaded);
    await render(fixture);
    fixture.componentRef.setInput('readOnly', true);
    await render(fixture);
    expect(first.exportXml).toHaveBeenCalledOnce();
    expect(second.importXml).toHaveBeenCalledWith('<definitions id="edited" />');
    expect(factory.mock.calls[1]?.[1]).toEqual(expect.objectContaining({ readOnly: true }));
    expect(loaded).toHaveBeenCalledOnce();
    expect(first.destroy).toHaveBeenCalledOnce();
    fixture.destroy();
  });

  it('destroys an adapter that resolves after the component was destroyed', async () => {
    let resolveFactory: ((adapter: BpmnEditorAdapter) => void) | undefined;
    const factory = vi.fn(
      () =>
        new Promise<BpmnEditorAdapter>((resolve) => {
          resolveFactory = resolve;
        }),
    );
    const fixture = setup(factory);
    fixture.detectChanges();
    TestBed.inject(ApplicationRef).tick();
    await Promise.resolve();
    fixture.destroy();
    const lateAdapter = createAdapter();
    resolveFactory?.(lateAdapter);
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(lateAdapter.destroy).toHaveBeenCalledOnce();
    expect(lateAdapter.importXml).not.toHaveBeenCalled();
  });
});
