import type { Observable } from 'rxjs';
import type {
  BlockDto,
  BlockModelsDto,
  FlowDetailDto,
  FlowSummaryDto,
  ModelRoleDto,
  PublishRequest,
  SaveDraftRequest,
} from '../models/workflow.dto';

export abstract class WorkflowApi {
  abstract readonly isDemo: boolean;
  abstract listBlocks(service: string): Observable<readonly BlockDto[]>;
  abstract listBlockModels(blockKey: string, service: string): Observable<BlockModelsDto>;
  abstract listFunctions(service: string): Observable<readonly string[]>;
  abstract listModelRoles(): Observable<readonly ModelRoleDto[]>;
  abstract listFlows(): Observable<readonly FlowSummaryDto[]>;
  abstract getFlow(key: string): Observable<FlowDetailDto>;
  abstract saveDraft(key: string, request: SaveDraftRequest): Observable<{ readonly revision: number }>;
  abstract discardDraft(key: string): Observable<void>;
  abstract publishFlow(key: string, request: PublishRequest): Observable<{ readonly version: number }>;
}
