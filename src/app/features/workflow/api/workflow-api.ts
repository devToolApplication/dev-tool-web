import type { Observable } from 'rxjs';
import type {
  BlockDto,
  FlowDetailDto,
  FlowSummaryDto,
  ModelRoleDto,
  PublishRequest,
  SaveDraftRequest,
} from '../models/workflow.dto';

export abstract class WorkflowApi {
  abstract readonly isDemo: boolean;
  abstract listBlocks(): Observable<readonly BlockDto[]>;
  abstract listModelRoles(): Observable<readonly ModelRoleDto[]>;
  abstract listFlows(): Observable<readonly FlowSummaryDto[]>;
  abstract getFlow(key: string): Observable<FlowDetailDto>;
  abstract saveDraft(key: string, request: SaveDraftRequest): Observable<{ readonly revision: number }>;
  abstract discardDraft(key: string): Observable<void>;
  abstract publishFlow(key: string, request: PublishRequest): Observable<{ readonly version: number }>;
}
