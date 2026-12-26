import type { Provider } from '@angular/core';
import { environment } from '../../../../enviroment/environment';
import { DemoWorkflowApiService } from './demo/demo-workflow-api.service';
import { WorkflowApiService } from './workflow-api.service';
import { WorkflowApi } from './workflow-api';

export function provideWorkflowApi(mock: boolean = environment.workflowMock): Provider[] {
  return mock
    ? [DemoWorkflowApiService, { provide: WorkflowApi, useExisting: DemoWorkflowApiService }]
    : [WorkflowApiService, { provide: WorkflowApi, useExisting: WorkflowApiService }];
}
