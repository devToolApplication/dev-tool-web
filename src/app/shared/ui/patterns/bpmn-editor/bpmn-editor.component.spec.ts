import { ApplicationRef, signal } from '@angular/core';
import type { WritableSignal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { I18nService } from '@core/i18n/i18n.service';
import { SharedModule } from '@shared/shared.module';
import { provideSharedTesting } from '@shared/testing/shared-test.providers';
import { ViewportService } from '@core/browser/viewport.service';
import { BpmnEditorComponent } from './bpmn-editor.component';
import { BPMN_ADAPTER_FACTORY } from './bpmn-editor.adapter';
import type { BpmnEditorAdapter } from './bpmn-editor.adapter';
import type { BpmnEditorEvents, BpmnEditorOptions } from './bpmn-editor.adapter';
import type { BpmnPanelContext } from './bpmn-editor.models';
import { EMPTY_BPMN_PANEL } from './bpmn-editor.models';

type AdapterDouble = BpmnEditorAdapter & {
  readonly exportXml: ReturnType<typeof vi.fn<() => Promise<string>>>;
  readonly attachPropertiesPanel: ReturnType<typeof vi.fn<(host: HTMLElement) => void>>;
  readonly detachPropertiesPanel: ReturnType<typeof vi.fn<() => void>>;
  readonly destroy: ReturnType<typeof vi.fn<() => void>>;
  readonly refreshLabels: ReturnType<typeof vi.fn<() => void>>;
  readonly setMarkers: ReturnType<typeof vi.fn<(ids: readonly string[]) => void>>;
  readonly setElementMarkers: ReturnType<typeof vi.fn>;
  readonly setOverlays: ReturnType<typeof vi.fn>;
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
    attachPropertiesPanel: vi.fn<(host: HTMLElement) => void>(),
    detachPropertiesPanel: vi.fn<() => void>(),
    setMarkers: vi.fn<(ids: readonly string[]) => void>(),
    setElementMarkers: vi.fn(),
    setOverlays: vi.fn(),
    refreshLabels: vi.fn<() => void>(),
    destroy: vi.fn(),
  } as unknown as AdapterDouble;
}

function setup(factory: ReturnType<typeof vi.fn>) {
  TestBed.resetTestingModule();
  TestBed.configureTestingModule({
    imports: [SharedModule],
    providers: [
      ...provideSharedTesting(),
      { provide: BPMN_ADAPTER_FACTORY, useValue: factory },
      {
        provide: ViewportService,
        useValue: { isDesktop: signal(false), isTabletUp: signal(true) },
      },
    ],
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
    const factory = vi.fn(
      async (_host: HTMLElement, options: BpmnEditorOptions, events: BpmnEditorEvents) => {
        adapterOptions = options;
        adapterEvents = events;
        return adapter;
      },
    );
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

  it('forwards run diagram markers and overlays to the shared adapter', async () => {
    const adapter = createAdapter();
    const factory = vi.fn(async () => adapter);
    const fixture = setup(factory);
    fixture.componentRef.setInput('elementMarkers', [{ id: 'Task_1', marker: 'app-bpmn-run-done' }]);
    fixture.componentRef.setInput('overlays', [{ id: 'Task_1', label: '×2' }]);
    await render(fixture);

    expect(adapter.setElementMarkers).toHaveBeenCalledWith([
      { id: 'Task_1', marker: 'app-bpmn-run-done' },
    ]);
    expect(adapter.setOverlays).toHaveBeenCalledWith([{ id: 'Task_1', label: '×2' }]);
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

  it('attaches tablet properties to the drawer without recreating the adapter', async () => {
    const adapter = createAdapter();
    let adapterEvents: BpmnEditorEvents | undefined;
    const factory = vi.fn(
      async (_host: HTMLElement, _options: BpmnEditorOptions, events: BpmnEditorEvents) => {
        adapterEvents = events;
        return adapter;
      },
    );
    const fixture = setup(factory);
    await render(fixture);

    adapterEvents?.selected('task-1');
    await render(fixture);

    expect(document.body.querySelector('.app-drawer__panel')).not.toBeNull();
    const propertiesHost = document.body.querySelector<HTMLElement>('[data-bpmn-properties-host]');
    expect(propertiesHost).toBeInstanceOf(HTMLElement);
    expect(adapter.attachPropertiesPanel).toHaveBeenCalledWith(propertiesHost);
    expect(factory).toHaveBeenCalledOnce();
    fixture.destroy();
  });

  it('keeps the adapter and selection when the tablet properties drawer attaches', async () => {
    const adapter = createAdapter();
    let adapterEvents: BpmnEditorEvents | undefined;
    const factory = vi.fn(
      async (_host: HTMLElement, _options: BpmnEditorOptions, events: BpmnEditorEvents) => {
        adapterEvents = events;
        return adapter;
      },
    );
    const fixture = setup(factory);
    const selected = vi.fn();
    fixture.componentInstance.selected.subscribe(selected);
    await render(fixture);

    adapterEvents?.selected('task-1');
    await render(fixture);

    expect(document.body.querySelector('.app-drawer__panel')).not.toBeNull();
    expect(factory).toHaveBeenCalledOnce();
    expect(selected).toHaveBeenLastCalledWith('task-1');
    expect(adapter.destroy).not.toHaveBeenCalled();
    fixture.destroy();
  });

  it('keeps the adapter across tablet drawer close and desktop breakpoint changes', async () => {
    const adapter = createAdapter();
    let adapterEvents: BpmnEditorEvents | undefined;
    const factory = vi.fn(
      async (_host: HTMLElement, _options: BpmnEditorOptions, events: BpmnEditorEvents) => {
        adapterEvents = events;
        return adapter;
      },
    );
    const fixture = setup(factory);
    const viewport = TestBed.inject(ViewportService) as unknown as {
      readonly isDesktop: WritableSignal<boolean>;
    };
    const selected = vi.fn();
    fixture.componentInstance.selected.subscribe(selected);
    await render(fixture);
    adapterEvents?.selected('task-1');
    await render(fixture);

    viewport.isDesktop.set(true);
    await render(fixture);
    const desktopPropertiesHost = fixture.nativeElement.querySelector(
      '.app-bpmn-editor__properties',
    ) as HTMLElement | null;
    expect(adapter.attachPropertiesPanel).toHaveBeenLastCalledWith(desktopPropertiesHost);
    expect(factory).toHaveBeenCalledOnce();

    viewport.isDesktop.set(false);
    await render(fixture);
    await render(fixture);
    const drawerPropertiesHost = document.body.querySelector<HTMLElement>(
      '[data-bpmn-properties-host]',
    );
    expect(adapter.attachPropertiesPanel).toHaveBeenLastCalledWith(drawerPropertiesHost);
    expect(factory).toHaveBeenCalledOnce();

    adapter.detachPropertiesPanel.mockClear();
    fixture.componentInstance.onPropertiesDrawerChange(false);
    await render(fixture);
    expect(adapter.detachPropertiesPanel).toHaveBeenCalledOnce();
    expect(factory).toHaveBeenCalledOnce();
    expect(selected).toHaveBeenLastCalledWith('task-1');
    fixture.destroy();
  });

  it('does not re-import after a panel rebuild when only markers change', async () => {
    const first = createAdapter();
    const second = createAdapter();
    const factory = vi.fn().mockResolvedValueOnce(first).mockResolvedValueOnce(second);
    const fixture = setup(factory);
    await render(fixture);

    fixture.componentRef.setInput('panel', { ...EMPTY_BPMN_PANEL });
    await render(fixture);
    await vi.waitFor(() => expect(second.importXml).toHaveBeenCalledTimes(1));
    fixture.componentRef.setInput('markedIds', ['translate']);
    await render(fixture);
    await vi.waitFor(() => expect(second.setMarkers).toHaveBeenLastCalledWith(['translate']));

    expect(second.importXml).toHaveBeenCalledTimes(1);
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

  it('forwards markers and overlays that change after the diagram is drawn', async () => {
    const adapter = createAdapter();
    const fixture = setup(vi.fn(async () => adapter));
    await render(fixture);

    fixture.componentRef.setInput('elementMarkers', [{ id: 'Task_1', marker: 'app-bpmn-run-failed' }]);
    fixture.componentRef.setInput('overlays', [{ id: 'Task_1', label: '×3' }]);
    await render(fixture);

    expect(adapter.setElementMarkers).toHaveBeenLastCalledWith([
      { id: 'Task_1', marker: 'app-bpmn-run-failed' },
    ]);
    expect(adapter.setOverlays).toHaveBeenLastCalledWith([{ id: 'Task_1', label: '×3' }]);
    fixture.destroy();
  });
});
