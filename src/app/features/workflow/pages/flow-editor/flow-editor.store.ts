import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { HttpErrorResponse } from '@angular/common/http';
import { ApiEnvelopeError, extractErrorCode } from '@core/http/error-message';
import { EMPTY, catchError, forkJoin, of, switchMap } from 'rxjs';
import type { Subscription } from 'rxjs';
import { WorkflowApi } from '../../api/workflow-api';
import { checkFlow } from '../../models/flow-check';
import { workflowErrorMessage } from '../../models/workflow-error-message';
import type { FlowGraph } from '../../../../shared/ui/patterns/bpmn-editor/bpmn-editor.models';
import type {
  BlockDto,
  BlockModelsDto,
  FlowDetailDto,
  ModelRoleDto,
  WorkflowFieldErrorDto,
} from '../../models/workflow.dto';
import type { FlowProblem, FlowRules } from '../../models/flow-check';

function validationErrorsFrom(error: unknown): readonly WorkflowFieldErrorDto[] {
  let data: unknown;
  if (error instanceof HttpErrorResponse) {
    const body: unknown = error.error;
    if (typeof body !== 'object' || body === null || !('data' in body)) return [];
    data = body.data;
  } else if (typeof error === 'object' && error !== null && 'data' in error) {
    data = error.data;
  }

  if (typeof data !== 'object' || data === null || !('errors' in data) || !Array.isArray(data.errors)) return [];

  return data.errors.filter((item: unknown): item is WorkflowFieldErrorDto => {
    if (typeof item !== 'object' || item === null || !('field' in item) || !('code' in item) || !('message' in item)) {
      return false;
    }
    return (typeof item.field === 'string' || item.field === null) &&
      typeof item.code === 'string' && typeof item.message === 'string';
  });
}

function errorStatus(error: unknown): number | null {
  if (error instanceof HttpErrorResponse || error instanceof ApiEnvelopeError) return error.status;
  return null;
}

function isWorkflowValidationError(error: unknown): boolean {
  return errorStatus(error) === 422 || extractErrorCode(error) === 'WORKFLOW_INVALID';
}

const LEGACY_SERVICE = 'novel-translate-service';
const EMPTY_BLOCK_MODELS: BlockModelsDto = { models: [], aliases: {} };

@Injectable()
export class FlowEditorStore {
  private readonly api = inject(WorkflowApi);
  private readonly destroyRef = inject(DestroyRef);
  private readonly _detail = signal<FlowDetailDto | null>(null);
  private readonly _blocks = signal<readonly BlockDto[]>([]);
  private readonly _roles = signal<readonly ModelRoleDto[]>([]);
  private readonly _functions = signal<readonly string[]>([]);
  private readonly _modelsByBlock = signal<ReadonlyMap<string, BlockModelsDto>>(new Map());
  private readonly _graph = signal<FlowGraph | null>(null);
  private readonly _isLoading = signal(false);
  private readonly _isSaving = signal(false);
  private readonly _isDirty = signal(false);
  private readonly _isBroken = signal(false);
  private readonly _hasConflict = signal(false);
  private readonly _loadError = signal<string | null>(null);
  private readonly _actionError = signal<string | null>(null);
  private readonly _validationErrors = signal<readonly WorkflowFieldErrorDto[]>([]);
  private readonly _xml = signal('');
  private readonly _diagramKey = signal(0);
  private loadRequest: Subscription | null = null;
  private loadVersion = 0;
  private editVersion = 0;
  private readonly loadedModelBlocks = new Set<string>();
  private readonly modelRequestVersions = new Map<string, number>();

  readonly detail = this._detail.asReadonly();
  readonly blocks = this._blocks.asReadonly();
  readonly roles = this._roles.asReadonly();
  readonly functions = this._functions.asReadonly();
  readonly modelsByBlock = this._modelsByBlock.asReadonly();
  readonly graph = this._graph.asReadonly();
  readonly isLoading = this._isLoading.asReadonly();
  readonly isSaving = this._isSaving.asReadonly();
  readonly isDirty = this._isDirty.asReadonly();
  readonly isBroken = this._isBroken.asReadonly();
  readonly hasConflict = this._hasConflict.asReadonly();
  readonly loadError = this._loadError.asReadonly();
  readonly actionError = this._actionError.asReadonly();
  readonly validationErrors = this._validationErrors.asReadonly();
  readonly xml = this._xml.asReadonly();
  readonly diagramKey = this._diagramKey.asReadonly();
  readonly rules = computed<FlowRules | null>(() => {
    const detail = this._detail();
    if (detail === null) return null;
    return {
      blocks: new Map(this._blocks().map((block) => [block.key, block])),
      roleKeys: new Set(this._roles().map((role) => role.key)),
      startGives: detail.startGives,
      endNeeds: detail.endNeeds,
    };
  });
  readonly problems = computed<readonly FlowProblem[]>(() => {
    const graph = this._graph();
    const rules = this.rules();
    return graph === null || rules === null ? [] : checkFlow(graph, rules);
  });
  readonly canSave = computed(() => this._isDirty() && !this._isBroken() && !this._isSaving());
  readonly canPublish = computed(() => {
    const detail = this._detail();
    return !this.isDemo && detail !== null && this._graph() !== null && this.problems().length === 0 &&
      !this._isBroken() && !this._isLoading() && !this._isSaving() && (detail.hasDraft || this._isDirty());
  });
  readonly isDemo = this.api.isDemo;

  load(key: string): void {
    this.loadRequest?.unsubscribe();
    const loadVersion = ++this.loadVersion;
    this._isLoading.set(true);
    this._isSaving.set(false);
    this._loadError.set(null);
    this._actionError.set(null);
    this._detail.set(null);
    this._blocks.set([]);
    this._roles.set([]);
    this._functions.set([]);
    this._modelsByBlock.set(new Map());
    this.loadedModelBlocks.clear();
    this.modelRequestVersions.clear();
    this._graph.set(null);
    this._isDirty.set(false);
    this._isBroken.set(false);
    this._hasConflict.set(false);
    this._validationErrors.set([]);
    this._xml.set('');

    this.loadRequest = this.api.getFlow(key).pipe(
      switchMap((detail) => {
        const service = detail.service || LEGACY_SERVICE;
        return forkJoin({
          detail: of(detail),
          blocks: this.api.listBlocks(service),
          functions: this.api.listFunctions(service).pipe(
            catchError(() => of([] as readonly string[])),
          ),
          roles: this.api.listModelRoles(),
        });
      }),
      takeUntilDestroyed(this.destroyRef),
    ).subscribe({
      next: ({ detail, blocks, functions, roles }) => {
        if (loadVersion !== this.loadVersion) return;
        this._detail.set(detail);
        this._blocks.set(blocks);
        this._roles.set(roles);
        this._functions.set(functions);
        this._xml.set(detail.xml);
        this._diagramKey.update((value) => value + 1);
        this._isLoading.set(false);
      },
      error: (error: unknown) => {
        if (loadVersion !== this.loadVersion) return;
        this._loadError.set(workflowErrorMessage(error, 'read', 'workflow.flows.loadFailed'));
        this._isLoading.set(false);
      },
    });
  }

  graphLoaded(graph: FlowGraph): void {
    this._graph.set(graph);
    this._isBroken.set(false);
    this._isDirty.set(false);
    this.loadGraphModels();
  }

  private loadGraphModels(): void {
    const graph = this._graph();
    if (graph === null) return;
    const aiBlockKeys = new Set(graph.nodes
      .map((node) => node.block)
      .filter((blockKey): blockKey is string =>
        blockKey !== null && this._blocks().some((block) => block.key === blockKey && block.usesAi)));
    for (const blockKey of aiBlockKeys) this.loadBlockModels(blockKey);
  }

  blockChosen(blockKey: string): void {
    this.loadBlockModels(blockKey, true);
  }

  private loadBlockModels(blockKey: string, refresh = false): void {
    const detail = this._detail();
    if (detail === null || !this._blocks().some((block) => block.key === blockKey && block.usesAi)) return;
    if (!refresh && this.loadedModelBlocks.has(blockKey)) return;
    this.loadedModelBlocks.add(blockKey);
    const loadVersion = this.loadVersion;
    const requestVersion = (this.modelRequestVersions.get(blockKey) ?? 0) + 1;
    this.modelRequestVersions.set(blockKey, requestVersion);
    this.api.listBlockModels(blockKey, detail.service || LEGACY_SERVICE)
      .pipe(
        catchError(() => of(EMPTY_BLOCK_MODELS)),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((models) => {
        if (loadVersion !== this.loadVersion || this.modelRequestVersions.get(blockKey) !== requestVersion) return;
        this._modelsByBlock.update((current) => new Map(current).set(blockKey, models));
      });
  }

  graphEdited(graph: FlowGraph): void {
    this._graph.set(graph);
    this.editVersion += 1;
    this._isDirty.set(true);
    this._isBroken.set(false);
    this._validationErrors.set([]);
    this.loadGraphModels();
  }

  importFailed(): void {
    this._graph.set(null);
    this._isBroken.set(true);
  }

  save(xml: string): void {
    const detail = this._detail();
    if (detail === null || !this.canSave()) return;
    const editVersion = this.editVersion;
    const loadVersion = this.loadVersion;
    this._actionError.set(null);
    this._validationErrors.set([]);
    this._isSaving.set(true);
    this.api.saveDraft(detail.key, { xml, revision: detail.revision })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ({ revision }) => {
          if (loadVersion !== this.loadVersion) return;
          this.recordDraftSaved(revision, editVersion);
          this._isSaving.set(false);
        },
        error: (error: unknown) => {
          if (loadVersion !== this.loadVersion) return;
          this.recordActionError(error);
          if (isWorkflowValidationError(error)) this._validationErrors.set(validationErrorsFrom(error));
        },
      });
  }

  publish(xml: string): void {
    const detail = this._detail();
    if (detail === null || !this.canPublish()) return;
    const editVersion = this.editVersion;
    const loadVersion = this.loadVersion;
    this._actionError.set(null);
    this._validationErrors.set([]);
    this._isSaving.set(true);
    const revision = this._isDirty()
      ? this.api.saveDraft(detail.key, { xml, revision: detail.revision }).pipe(
        switchMap(({ revision: savedRevision }) => {
          if (loadVersion !== this.loadVersion) return EMPTY;
          this.recordDraftSaved(savedRevision, editVersion);
          return of(savedRevision);
        }),
      )
      : of(detail.revision);

    revision.pipe(
      switchMap((currentRevision) => {
        if (loadVersion !== this.loadVersion) return EMPTY;
        return this.api.publishFlow(detail.key, { revision: currentRevision });
      }),
      takeUntilDestroyed(this.destroyRef),
    ).subscribe({
      next: ({ version }) => {
        if (loadVersion !== this.loadVersion) return;
        this._detail.update((current) => current === null ? null : {
          ...current,
          publishedVersion: version,
          hasDraft: false,
        });
        if (editVersion === this.editVersion) this._isDirty.set(false);
        this._hasConflict.set(false);
        this._isSaving.set(false);
      },
      error: (error: unknown) => {
        if (loadVersion !== this.loadVersion) return;
        this.recordActionError(error);
        if (isWorkflowValidationError(error)) this._validationErrors.set(validationErrorsFrom(error));
      },
    });
  }

  discard(): void {
    const detail = this._detail();
    if (detail === null || this._isSaving()) return;
    const loadVersion = this.loadVersion;
    this._actionError.set(null);
    this._isSaving.set(true);
    this.api.discardDraft(detail.key).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        if (loadVersion !== this.loadVersion) return;
        this._isSaving.set(false);
        this.load(detail.key);
      },
      error: (error: unknown) => {
        if (loadVersion === this.loadVersion) this.recordActionError(error);
      },
    });
  }

  private recordDraftSaved(revision: number, savedEditVersion: number): void {
    this._detail.update((current) => current === null ? null : { ...current, revision, hasDraft: true });
    if (savedEditVersion === this.editVersion) this._isDirty.set(false);
    this._hasConflict.set(false);
  }

  private recordActionError(error: unknown): void {
    this._actionError.set(workflowErrorMessage(error, 'write', 'shared.confirm.actionFailed'));
    const errorCode = extractErrorCode(error);
    this._hasConflict.set(errorStatus(error) === 409 || errorCode === 'AI_AGENT_WORKFLOW_DRAFT_CONFLICT' ||
      errorCode === 'WORKFLOW_REVISION_CONFLICT');
    this._isSaving.set(false);
  }
}
