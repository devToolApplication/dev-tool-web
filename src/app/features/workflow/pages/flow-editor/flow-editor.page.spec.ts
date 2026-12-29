import { signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { ActivatedRoute, convertToParamMap } from '@angular/router';
import { BehaviorSubject, of, throwError } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { PermissionService } from '@core/auth/permission.service';
import { ToastService } from '@core/notifications/toast.service';
import { ConfirmDialogService } from '@shared/ui/overlay/confirm-dialog/confirm-dialog.service';
import { BPMN_ADAPTER_FACTORY } from '@shared/ui/patterns/bpmn-editor/bpmn-editor.adapter';
import type { BpmnEditorAdapter } from '@shared/ui/patterns/bpmn-editor/bpmn-editor.adapter';
import type { FlowGraph } from '@shared/ui/patterns/bpmn-editor/bpmn-editor.models';
import { ViewportService } from '@core/browser/viewport.service';
import { WorkflowApi } from '../../api/workflow-api';
import { WorkflowModule } from '../../workflow.module';
import type { FlowDetailDto } from '../../models/workflow.dto';
import { FlowEditorPage } from './flow-editor.page';
import { FlowEditorStore } from './flow-editor.store';
import { EdgePanelComponent } from './panels/edge-panel/edge-panel.component';

const graph: FlowGraph = {
  nodes: [
    { id: 'start', kind: 'start', name: 'Bắt đầu', block: null, modelRole: null, retry: null, maxRounds: null },
    { id: 'done', kind: 'end', name: 'Xong', block: 'done', modelRole: null, retry: null, maxRounds: null },
  ],
  edges: [{
    id: 'to-done', source: 'start', target: 'done', name: '', when: null,
    condition: null, order: null, isDefault: false,
  }],
};

const flow: FlowDetailDto = {
  key: 'flow-a',
  name: 'Luồng A',
  xml: '<definitions id="original" />',
  publishedVersion: 1,
  hasDraft: true,
  revision: 1,
  startGives: [],
  endNeeds: [],
};

async function setup(options: {
  readonly permission?: boolean;
  readonly tablet?: boolean;
  readonly desktop?: boolean;
  readonly demo?: boolean;
  readonly getFlow?: (key: string) => ReturnType<WorkflowApi['getFlow']>;
  readonly saveDraft?: WorkflowApi['saveDraft'];
  readonly discardDraft?: WorkflowApi['discardDraft'];
  readonly publishFlow?: WorkflowApi['publishFlow'];
  readonly waitForEditor?: boolean;
  readonly importXml?: () => Promise<FlowGraph>;
} = {}) {
  TestBed.resetTestingModule();
  const routeParams = new BehaviorSubject(convertToParamMap({ key: 'flow-a' }));
  const getFlow = vi.fn(options.getFlow ?? (() => of(flow)));
  const saveDraft = vi.fn(options.saveDraft ?? (() => of({ revision: 2 })));
  const discardDraft = vi.fn(options.discardDraft ?? (() => of(undefined)));
  const publishFlow = vi.fn(options.publishFlow ?? (() => of({ version: 2 })));
  const api = {
    isDemo: options.demo ?? false,
    listBlocks: vi.fn(() => of([])),
    listModelRoles: vi.fn(() => of([])),
    listFlows: vi.fn(() => of([])),
    getFlow,
    saveDraft,
    discardDraft,
    publishFlow,
  };
  const confirm = { confirm: vi.fn().mockResolvedValue(true) };
  const toast = { error: vi.fn(), success: vi.fn(), info: vi.fn() };
  const reconnect = vi.fn().mockReturnValue(true);
  const startCreate = vi.fn();
  const adapter = {
    importXml: vi.fn(options.importXml ?? (async () => graph)),
    exportXml: vi.fn().mockResolvedValue('<definitions id="edited" />'),
    setMarkers: vi.fn(),
    startCreate,
    setBlock: vi.fn(),
    updateNode: vi.fn(),
    updateEdge: vi.fn(),
    reconnect,
    select: vi.fn(),
    remove: vi.fn(),
    undo: vi.fn(),
    zoom: vi.fn(),
    destroy: vi.fn(),
  } as unknown as BpmnEditorAdapter;
  const createAdapter = vi.fn(async () => adapter);
  TestBed.configureTestingModule({
    imports: [WorkflowModule],
    providers: [
      { provide: ActivatedRoute, useValue: { paramMap: routeParams.asObservable() } },
      { provide: WorkflowApi, useValue: api },
      { provide: PermissionService, useValue: { has: () => options.permission ?? true } },
      { provide: ConfirmDialogService, useValue: confirm },
      { provide: ToastService, useValue: toast },
      { provide: ViewportService, useValue: { isTabletUp: signal(options.tablet ?? true), isDesktop: signal(options.desktop ?? true) } },
      { provide: BPMN_ADAPTER_FACTORY, useValue: createAdapter },
    ],
  });
  const fixture = TestBed.createComponent(FlowEditorPage);
  fixture.detectChanges();
  await fixture.whenStable();
  fixture.detectChanges();
  const store = fixture.debugElement.injector.get(FlowEditorStore);
  if (options.waitForEditor !== false && !options.getFlow) {
    await vi.waitFor(() => expect(store.graph()).not.toBeNull());
  }
  return { fixture, page: fixture.componentInstance, store, confirm, toast, adapter, reconnect, startCreate, createAdapter, routeParams, api };
}

describe('FlowEditorPage', () => {
  it('renders loading, error, and loaded states', async () => {
    const response = new BehaviorSubject<FlowDetailDto | null>(null);
    const context = await setup({
      getFlow: () => response as ReturnType<WorkflowApi['getFlow']>,
      waitForEditor: false,
    });
    expect(context.store.isLoading()).toBe(true);
    expect((context.fixture.nativeElement as HTMLElement).querySelector('app-loading-skeleton')).not.toBeNull();

    response.error(new HttpErrorResponse({ status: 503, error: { errorMessage: 'Không tải được luồng' } }));
    context.fixture.detectChanges();
    expect((context.fixture.nativeElement as HTMLElement).querySelector('app-error-state')).not.toBeNull();
    context.fixture.destroy();

    const loaded = await setup();
    expect((loaded.fixture.nativeElement as HTMLElement).textContent).toContain('Luồng A');
    expect((loaded.fixture.nativeElement as HTMLElement).querySelector('app-bpmn-editor')).not.toBeNull();
  });

  it('does not render the check bar before the diagram graph loads', async () => {
    const { fixture, store } = await setup({
      waitForEditor: false,
      importXml: () => Promise.reject(new Error('Import failed')),
    });

    expect(store.graph()).toBeNull();
    expect((fixture.nativeElement as HTMLElement).querySelector('wf-check-bar')).toBeNull();
  });

  it('explains a broken draft and clears the alert after discarding it', async () => {
    let hasDraft = true;
    let importCount = 0;
    const { fixture, page, store, api } = await setup({
      waitForEditor: false,
      getFlow: () => of({ ...flow, hasDraft }),
      discardDraft: () => {
        hasDraft = false;
        return of(undefined);
      },
      importXml: () => {
        importCount += 1;
        return importCount === 1 ? Promise.reject(new Error('Invalid BPMN')) : Promise.resolve(graph);
      },
    });
    await vi.waitFor(() => expect(store.isBroken()).toBe(true));
    fixture.detectChanges();
    const notices = (fixture.nativeElement as HTMLElement).querySelector('.wf-editor__notices');

    expect(store.isBroken()).toBe(true);
    expect(notices?.querySelectorAll('app-alert')).toHaveLength(1);
    expect(notices?.textContent).toContain('Không mở được sơ đồ này');
    expect(notices?.textContent).toContain('Bản nháp bị hỏng. Bấm Bỏ nháp để quay về bản đang chạy.');

    await page.discardDraft();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(api.discardDraft).toHaveBeenCalledWith(flow.key);
    expect(store.isBroken()).toBe(false);
    expect((fixture.nativeElement as HTMLElement).querySelector('.wf-editor__notices app-alert')).toBeNull();
  });

  it('tells phone users to open a computer to discard a broken draft', async () => {
    const { fixture } = await setup({
      tablet: false,
      desktop: false,
      waitForEditor: false,
      importXml: () => Promise.reject(new Error('Invalid BPMN')),
    });
    await vi.waitFor(() => expect(fixture.debugElement.injector.get(FlowEditorStore).isBroken()).toBe(true));
    fixture.detectChanges();
    const notices = (fixture.nativeElement as HTMLElement).querySelector('.wf-editor__notices');

    expect(notices?.textContent).toContain('Hãy mở luồng trên máy tính để bỏ nháp');
    expect((fixture.nativeElement as HTMLElement).querySelector('[aria-label="Bỏ nháp"]')).toBeNull();
  });

  it('shows reload and BPMN-file guidance when the published diagram cannot be opened', async () => {
    const { fixture } = await setup({
      getFlow: () => of({ ...flow, hasDraft: false }),
      waitForEditor: false,
      importXml: () => Promise.reject(new Error('Invalid BPMN')),
    });
    await vi.waitFor(() => expect(fixture.debugElement.injector.get(FlowEditorStore).isBroken()).toBe(true));
    fixture.detectChanges();

    expect((fixture.nativeElement as HTMLElement).querySelector('.wf-editor__notices')?.textContent)
      .toContain('Tải lại trang; nếu vẫn lỗi thì xem file BPMN để kiểm tra.');
  });

  it('shows only the conflict alert after a save revision conflict', async () => {
    const saveDraft = vi.fn(() => throwError(() => new HttpErrorResponse({
      status: 409,
      error: { errorMessage: 'Draft changed elsewhere' },
    })));
    const { fixture, page, store } = await setup({ saveDraft });
    store.graphEdited(graph);

    await page.saveDraft();
    fixture.detectChanges();

    const notices = (fixture.nativeElement as HTMLElement).querySelector('.wf-editor__notices');
    expect(store.hasConflict()).toBe(true);
    expect(notices?.querySelectorAll('app-alert')).toHaveLength(1);
    expect(notices?.textContent).toContain('Bản nháp đã được thay đổi nơi khác');
    expect(notices?.textContent).not.toContain('Draft changed elsewhere');
  });

  it('uses read-only editor and removes edit controls without write permission', async () => {
    const { fixture } = await setup({ permission: false });

    expect(fixture.debugElement.query(By.css('app-bpmn-editor')).componentInstance.readOnly()).toBe(true);
    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelector('wf-block-palette')).toBeNull();
    expect(element.textContent).not.toContain('Lưu nháp');
    expect(element.textContent).not.toContain('Bỏ nháp');
  });

  it('uses read-only mode on phone screens', async () => {
    const { fixture } = await setup({ tablet: false, desktop: false });
    const element = fixture.nativeElement as HTMLElement;

    expect(fixture.debugElement.query(By.css('app-bpmn-editor')).componentInstance.readOnly()).toBe(true);
    expect(element.querySelector('wf-block-palette')).toBeNull();
    expect(element.querySelector('.wf-editor__canvas--phone')).not.toBeNull();
    expect(element.querySelector('.wf-editor__zoom')).not.toBeNull();
  });

  it('keeps the editor and zoom controls at tablet width while moving panels into a drawer', async () => {
    const { fixture, page } = await setup({ tablet: true, desktop: false });
    const element = fixture.nativeElement as HTMLElement;
    const drawer = fixture.debugElement.query(By.css('app-drawer')).componentInstance as {
      open: boolean;
      side: 'left' | 'right';
    };

    expect(fixture.debugElement.query(By.css('app-bpmn-editor')).componentInstance.readOnly()).toBe(false);
    expect(element.querySelector('.wf-editor__layout--desktop')).toBeNull();
    expect(element.querySelector('.wf-editor__canvas--palette')).not.toBeNull();
    expect(element.querySelector('app-drawer')).not.toBeNull();
    expect(element.querySelector('.wf-editor__zoom')).not.toBeNull();
    page.openPalette();
    fixture.detectChanges();
    expect(drawer.open).toBe(true);
    expect(drawer.side).toBe('left');
    page.onSelected('done');
    fixture.detectChanges();
    expect(drawer.side).toBe('right');
  });

  it('locks publish in demo mode', async () => {
    const { fixture } = await setup({ demo: true });

    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelector('app-alert')?.textContent ?? '').toContain('Bản thử, chưa chạy thật');
    expect(element.querySelector('app-alert')?.textContent ?? '').toContain('Chưa phát hành được vì chưa nối máy chủ.');
    expect(element.querySelector('[aria-label="Phát hành"]')?.getAttribute('disabled')).not.toBeNull();
  });

  it('uses the shell subtitle for the running version and keeps the summary for the demo notice', async () => {
    const { fixture } = await setup({ demo: true });
    const element = fixture.nativeElement as HTMLElement;

    expect(fixture.debugElement.query(By.css('app-page-shell')).componentInstance.layout).toBe('full');
    expect(element.querySelector('app-page-header h1')?.textContent).toContain('Luồng A');
    expect(element.querySelector('app-page-header p')?.textContent).toContain('Bản đang chạy: 1');
    expect(element.querySelector('[page-summary]')?.textContent).toContain('Bản thử, chưa chạy thật');
    expect(element.querySelector('[page-summary]')?.textContent).not.toContain('Bản 1');
    expect(element.querySelector('app-page-header .page-header__actions wf-editor-toolbar')).not.toBeNull();
    expect(element.querySelector('wf-editor-toolbar h1')).toBeNull();
  });

  it('saves XML exported from the editor', async () => {
    const { page, store, adapter, api } = await setup();
    store.graphEdited(graph);

    await page.saveDraft();

    expect(adapter.exportXml).toHaveBeenCalledOnce();
    expect(api.saveDraft).toHaveBeenCalledWith('flow-a', {
      xml: '<definitions id="edited" />',
      revision: 1,
    });
  });

  it('confirms publish with the chapter-version notice and publishes editor XML', async () => {
    const { page, confirm, api } = await setup();

    await page.publish();

    expect(confirm.confirm).toHaveBeenCalledWith(expect.objectContaining({
      message: 'workflow.editor.publish.message',
      variant: 'warning',
    }));
    expect(api.publishFlow).toHaveBeenCalledWith('flow-a', { revision: 1 });
  });

  it('renders server publish errors as plain clickable check lines and marks their elements', async () => {
    const publishFlow = vi.fn(() => throwError(() => new HttpErrorResponse({
      status: 422,
      error: {
        data: {
          errors: [{ field: 'done', code: 'END_NEED_MISSING', message: 'Backend requires one more output.' }],
        },
      },
    })));
    const { fixture, page, adapter } = await setup({ publishFlow });

    await page.publish();
    fixture.detectChanges();

    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelector('wf-check-bar')?.textContent).toContain('Backend requires one more output.');
    expect(element.querySelector('wf-check-bar')?.textContent).not.toContain('Sơ đồ chạy được');
    expect(fixture.debugElement.query(By.css('app-bpmn-editor')).componentInstance.markedIds()).toContain('done');
    element.querySelector('wf-check-bar app-button button')?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(adapter.select).toHaveBeenCalledWith('done');
  });

  it('shows accessible zoom controls and forwards each zoom action to the editor', async () => {
    const { fixture, adapter } = await setup();
    const buttons = Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('.wf-editor__zoom button'));

    expect(buttons.map((button) => button.getAttribute('aria-label'))).toEqual([
      'Phóng to', 'Thu nhỏ', 'Vừa khung',
    ]);
    buttons.forEach((button) => button.dispatchEvent(new MouseEvent('click', { bubbles: true })));
    expect(adapter.zoom).toHaveBeenNthCalledWith(1, 'in');
    expect(adapter.zoom).toHaveBeenNthCalledWith(2, 'out');
    expect(adapter.zoom).toHaveBeenNthCalledWith(3, 'fit');
  });

  it('confirms before discarding the draft', async () => {
    const { page, confirm, api } = await setup();

    await page.discardDraft();

    expect(confirm.confirm).toHaveBeenCalledWith(expect.objectContaining({
      message: 'workflow.editor.discard.message',
      variant: 'danger',
    }));
    expect(api.discardDraft).toHaveBeenCalledWith('flow-a');
  });

  it('uses store dirtiness for route guards and beforeunload', async () => {
    const { page, store, confirm } = await setup();
    store.graphEdited(graph);

    expect(page.hasUnsavedChanges()).toBe(true);
    await page.confirmLeave();
    expect(confirm.confirm).toHaveBeenCalledOnce();

    const event = new Event('beforeunload', { cancelable: true });
    page.onBeforeUnload(event as BeforeUnloadEvent);
    expect(event.defaultPrevented).toBe(true);
  });

  it('confirms conflict reload before loading the current flow without discarding', async () => {
    const { fixture, page, store, api } = await setup({
      saveDraft: () => throwError(() => new HttpErrorResponse({ status: 409, error: { errorMessage: 'Conflict' } })),
    });
    store.graphEdited(graph);
    store.save('<definitions id="edited" />');
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Tải lại');

    await page.reloadConflict();

    expect(api.getFlow).toHaveBeenCalledTimes(2);
    expect(api.getFlow).toHaveBeenLastCalledWith('flow-a');
    expect(api.discardDraft).not.toHaveBeenCalled();
  });

  it('does not reload a conflict when the user cancels the confirmation', async () => {
    const { page, store, confirm, api } = await setup({
      saveDraft: () => throwError(() => new HttpErrorResponse({ status: 409, error: { errorMessage: 'Conflict' } })),
    });
    store.graphEdited(graph);
    store.save('<definitions id="edited" />');
    confirm.confirm.mockResolvedValue(false);

    await page.reloadConflict();

    expect(api.getFlow).toHaveBeenCalledOnce();
  });

  it('reloads when the route key changes', async () => {
    const { fixture, routeParams, api } = await setup({
      getFlow: (key) => of({ ...flow, key, name: key }),
    });

    routeParams.next(convertToParamMap({ key: 'flow-b' }));
    fixture.detectChanges();
    await fixture.whenStable();

    expect(api.getFlow).toHaveBeenCalledWith('flow-b');
  });

  it('remounts the editor after discard reloads the same flow', async () => {
    const { fixture, store, createAdapter } = await setup();
    const firstEditor = fixture.nativeElement.querySelector('app-bpmn-editor');

    store.discard();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(createAdapter).toHaveBeenCalledTimes(2);
    expect(fixture.nativeElement.querySelector('app-bpmn-editor')).not.toBe(firstEditor);
  });

  it('prevents native drag before starting create and keeps keyboard click activation', async () => {
    const { page, startCreate } = await setup();
    const dragEvent = new Event('dragstart', { cancelable: true });

    page.onPalettePick({ block: 'done', event: dragEvent });
    expect(dragEvent.defaultPrevented).toBe(true);
    expect(startCreate).toHaveBeenCalledOnce();

    page.onPalettePick({ block: 'done', event: new MouseEvent('click', { detail: 0 }) });
    expect(startCreate).toHaveBeenCalledTimes(2);
  });

  it('updates legacy branch edges to expressions when editing the branch', async () => {
    const { fixture, page, store, adapter } = await setup();
    const conditionGraph: FlowGraph = {
      nodes: [
        { id: 'start', kind: 'start', name: 'Bắt đầu', block: null, modelRole: null, retry: null, maxRounds: null },
        { id: 'task', kind: 'task', name: 'Kiểm tra', block: 'translate', modelRole: null, retry: null, maxRounds: null },
        { id: 'branch', kind: 'gateway', name: 'Rẽ nhánh', block: 'branch', modelRole: null, retry: null, maxRounds: null },
        { id: 'done', kind: 'end', name: 'Xong', block: 'done', modelRole: null, retry: null, maxRounds: null },
      ],
      edges: [
        { id: 'to-task', source: 'start', target: 'task', name: '', when: null, condition: null, order: null, isDefault: false },
        { id: 'to-branch', source: 'task', target: 'branch', name: '', when: null, condition: null, order: null, isDefault: false },
        { id: 'branch-done', source: 'branch', target: 'done', name: '', when: 'done', condition: null, order: null, isDefault: false },
        { id: 'branch-stop', source: 'branch', target: 'done', name: '', when: 'blocked', condition: null, order: null, isDefault: false },
      ],
    };
    store.graphLoaded(conditionGraph);
    page.onSelected('branch-done');
    fixture.detectChanges();
    fixture.debugElement.query(By.directive(EdgePanelComponent)).componentInstance.conditionChange.emit({
      edgeId: 'branch-done',
      condition: 'result == "done"',
    });

    expect(adapter.updateEdge).toHaveBeenCalledWith('branch-done', {
      condition: 'result == "done"', order: 1, isDefault: false,
    });
    expect(adapter.updateEdge).toHaveBeenCalledWith('branch-stop', {
      condition: null, order: 2, isDefault: true,
    });
  });

  it('does not replace or remove wait and boundary nodes through page actions', async () => {
    const protectedGraph: FlowGraph = {
      nodes: [
        { id: 'wait', kind: 'wait', name: 'Chờ model', block: 'wait', modelRole: null, retry: null, maxRounds: null },
        { id: 'boundary', kind: 'waitBoundary', name: 'Chờ model', block: null, modelRole: null, retry: null, maxRounds: null },
      ],
      edges: [],
    };
    const { page, adapter, store } = await setup({ importXml: async () => protectedGraph });
    await vi.waitFor(() => expect(store.graph()).toEqual(protectedGraph));

    for (const id of ['wait', 'boundary']) {
      page.onSelected(id);
      page.onBlockChosen({ kind: 'task', block: 'translate', name: 'Dịch chương' });
      page.removeElement(id);
    }

    expect(adapter.setBlock).not.toHaveBeenCalled();
    expect(adapter.remove).not.toHaveBeenCalled();
  });

  it('renames the over route and connected stop block when the rounds count changes', async () => {
    const { page, store, adapter } = await setup();
    const roundsGraph: FlowGraph = {
      nodes: [
        { id: 'rounds', kind: 'gateway', name: 'Còn lượt sửa?', block: 'rounds', modelRole: null, retry: null, maxRounds: 5 },
        { id: 'stop', kind: 'end', name: 'Dừng', block: 'stop', modelRole: null, retry: null, maxRounds: null },
      ],
      edges: [{
        id: 'over', source: 'rounds', target: 'stop', name: '', when: 'over',
        condition: null, order: null, isDefault: false,
      }],
    };
    store.graphLoaded(roundsGraph);

    page.onRoundsChange({ gateId: 'rounds', value: 3 });

    expect(adapter.updateNode).toHaveBeenCalledWith('rounds', { maxRounds: 3 });
    expect(adapter.updateEdge).toHaveBeenCalledWith('over', { name: 'Quá 3 lượt' });
    expect(adapter.updateNode).toHaveBeenCalledWith('stop', { name: 'Dừng: quá 3 lượt' });
  });
});
