import { Injectable } from '@angular/core';
import { KeycloakService } from './keycloak.service';
import { environment } from '../../../enviroment/environment';

export type AppPermission =
  | 'ADMIN_OVERVIEW_READ'
  | 'AI_AGENT_READ'
  | 'AI_AGENT_CONFIG_WRITE'
  | 'AI_AGENT_SECRET_WRITE'
  | 'AI_AGENT_EXECUTE'
  | 'AI_AGENT_WORKFLOW_WRITE'
  | 'AI_AGENT_WORKFLOW_REVIEW'
  | 'TRADE_BOT_READ'
  | 'TRADE_BOT_CONFIG_WRITE'
  | 'TRADE_BOT_RUNTIME_OPERATE'
  | 'TOOL_READ'
  | 'TOOL_TOKEN_READ'
  | 'TOOL_VAULT_READ'
  | 'FILE_STORAGE_READ'
  | 'FILE_STORAGE_CONFIG_WRITE'
  | 'FILE_STORAGE_SECRET_WRITE'
  | 'JOB_SCHEDULER_READ'
  | 'JOB_SCHEDULER_WRITE'
  | 'JOB_SCHEDULER_RUN'
  | 'DATA_FORM_READ'
  | 'DATA_FORM_WRITE'
  | 'DATA_FORM_IMPORT_EXPORT'
  | 'DEVTOOLS_OPERATE'
  | 'FORM_CONFIG_CREATE'
  | 'FORM_CONFIG_UPDATE'
  | 'FORM_CONFIG_IMPORT'
  | 'FORM_CONFIG_EXPORT'
  | 'NOVEL_TRANSLATE_READ'
  | 'NOVEL_TRANSLATE_EXECUTE'
  | 'NOVEL_TRANSLATE_CONFIG_WRITE';

export type AppRole =
  | 'AI_AGENT_VIEWER'
  | 'AI_AGENT_OPERATOR'
  | 'AI_AGENT_ADMIN'
  | 'TRADE_BOT_VIEWER'
  | 'TRADE_BOT_OPERATOR'
  | 'TRADE_BOT_ADMIN'
  | 'FILE_STORAGE_VIEWER'
  | 'FILE_STORAGE_ADMIN'
  | 'JOB_VIEWER'
  | 'JOB_OPERATOR'
  | 'JOB_ADMIN'
  | 'DATA_FORM_VIEWER'
  | 'DATA_FORM_ADMIN'
  | 'DEVTOOLS_ADMIN'
  | 'NOVEL_TRANSLATE_VIEWER'
  | 'NOVEL_TRANSLATE_OPERATOR'
  | 'NOVEL_TRANSLATE_ADMIN';

export const APP_ROLE_PERMISSIONS: Record<AppRole, readonly AppPermission[]> = {
  AI_AGENT_VIEWER: ['ADMIN_OVERVIEW_READ', 'AI_AGENT_READ'],
  AI_AGENT_OPERATOR: [
    'ADMIN_OVERVIEW_READ',
    'AI_AGENT_READ',
    'AI_AGENT_EXECUTE',
    'AI_AGENT_WORKFLOW_REVIEW',
  ],
  AI_AGENT_ADMIN: [
    'ADMIN_OVERVIEW_READ',
    'AI_AGENT_READ',
    'AI_AGENT_EXECUTE',
    'AI_AGENT_WORKFLOW_REVIEW',
    'AI_AGENT_CONFIG_WRITE',
    'AI_AGENT_SECRET_WRITE',
    'AI_AGENT_WORKFLOW_WRITE',
  ],
  TRADE_BOT_VIEWER: ['ADMIN_OVERVIEW_READ', 'TRADE_BOT_READ'],
  TRADE_BOT_OPERATOR: ['ADMIN_OVERVIEW_READ', 'TRADE_BOT_READ', 'TRADE_BOT_RUNTIME_OPERATE'],
  TRADE_BOT_ADMIN: [
    'ADMIN_OVERVIEW_READ',
    'TRADE_BOT_READ',
    'TRADE_BOT_RUNTIME_OPERATE',
    'TRADE_BOT_CONFIG_WRITE',
  ],
  FILE_STORAGE_VIEWER: ['ADMIN_OVERVIEW_READ', 'FILE_STORAGE_READ'],
  FILE_STORAGE_ADMIN: [
    'ADMIN_OVERVIEW_READ',
    'FILE_STORAGE_READ',
    'FILE_STORAGE_CONFIG_WRITE',
    'FILE_STORAGE_SECRET_WRITE',
  ],
  JOB_VIEWER: ['ADMIN_OVERVIEW_READ', 'JOB_SCHEDULER_READ'],
  JOB_OPERATOR: ['ADMIN_OVERVIEW_READ', 'JOB_SCHEDULER_READ', 'JOB_SCHEDULER_RUN'],
  JOB_ADMIN: [
    'ADMIN_OVERVIEW_READ',
    'JOB_SCHEDULER_READ',
    'JOB_SCHEDULER_RUN',
    'JOB_SCHEDULER_WRITE',
  ],
  DATA_FORM_VIEWER: ['ADMIN_OVERVIEW_READ', 'DATA_FORM_READ'],
  DATA_FORM_ADMIN: [
    'ADMIN_OVERVIEW_READ',
    'DATA_FORM_READ',
    'DATA_FORM_WRITE',
    'DATA_FORM_IMPORT_EXPORT',
    'FORM_CONFIG_CREATE',
    'FORM_CONFIG_UPDATE',
    'FORM_CONFIG_IMPORT',
    'FORM_CONFIG_EXPORT',
  ],
  DEVTOOLS_ADMIN: ['ADMIN_OVERVIEW_READ', 'DEVTOOLS_OPERATE'],
  NOVEL_TRANSLATE_VIEWER: ['ADMIN_OVERVIEW_READ', 'NOVEL_TRANSLATE_READ'],
  NOVEL_TRANSLATE_OPERATOR: ['ADMIN_OVERVIEW_READ', 'NOVEL_TRANSLATE_READ', 'NOVEL_TRANSLATE_EXECUTE'],
  NOVEL_TRANSLATE_ADMIN: [
    'ADMIN_OVERVIEW_READ',
    'NOVEL_TRANSLATE_READ',
    'NOVEL_TRANSLATE_EXECUTE',
    'NOVEL_TRANSLATE_CONFIG_WRITE',
  ],
};

export const DEVELOPER_GROUP_ROLES: readonly AppRole[] = [
  'AI_AGENT_VIEWER',
  'AI_AGENT_OPERATOR',
  'AI_AGENT_ADMIN',
  'TRADE_BOT_VIEWER',
  'TRADE_BOT_OPERATOR',
  'TRADE_BOT_ADMIN',
  'FILE_STORAGE_VIEWER',
  'FILE_STORAGE_ADMIN',
  'JOB_VIEWER',
  'JOB_OPERATOR',
  'JOB_ADMIN',
  'DATA_FORM_VIEWER',
  'DATA_FORM_ADMIN',
  'DEVTOOLS_ADMIN',
  'NOVEL_TRANSLATE_VIEWER',
  'NOVEL_TRANSLATE_OPERATOR',
  'NOVEL_TRANSLATE_ADMIN',
];

@Injectable({ providedIn: 'root' })
export class PermissionService {
  private readonly fullAccessRoles = ['ADMIN', 'SUPER_ADMIN'];
  private readonly toolMcrsClientId = 'tool-mcrs';
  private hasWarned = false;

  constructor(private readonly keycloakService: KeycloakService) {}

  private hasBypassFlag(): boolean {
    if (typeof window === 'undefined') {
      return false;
    }

    const urlParams = new URLSearchParams(window.location.search);
    const hasParam =
      urlParams.has('dangerously-skip-permissions') || urlParams.get('skip-permissions') === 'true';
    const hasStorage = window.localStorage.getItem('dangerously-skip-permissions') === 'true';
    const hasEnv = (environment as { dangerouslySkipPermissions?: boolean }).dangerouslySkipPermissions === true;

    const shouldBypass = hasParam || hasStorage || hasEnv;

    if (shouldBypass && !this.hasWarned) {
      this.hasWarned = true;
      console.warn(
        '%c⚠️ DANGEROUSLY SKIP PERMISSIONS ACTIVE ⚠️\nAll permission checks are being bypassed.',
        'color: #ff3333; font-weight: bold; font-size: 14px; background-color: #ffe6e6; padding: 6px 12px; border: 2px solid #ff3333; border-radius: 4px;',
      );
    }

    return shouldBypass;
  }

  has(permission: AppPermission | string): boolean {
    if (permission === 'TOOL_TOKEN_READ' || permission === 'TOOL_VAULT_READ') {
      return this.keycloakService.hasClientRole('TOOL_ADMIN', this.toolMcrsClientId);
    }

    if (permission === 'TOOL_READ') {
      if (this.hasBypassFlag() || this.isFullAccess()) {
        return true;
      }

      return (
        this.keycloakService.hasClientRole('TOOL_VIEWER', this.toolMcrsClientId) ||
        this.keycloakService.hasClientRole('TOOL_ADMIN', this.toolMcrsClientId)
      );
    }

    if (this.hasBypassFlag()) {
      return true;
    }

    if (this.isFullAccess()) {
      return true;
    }

    if (this.keycloakService.hasRole(permission)) {
      return true;
    }

    return this.hasPermissionViaRole(permission);
  }

  hasAny(permissions: readonly string[]): boolean {
    return permissions.some((p) => this.has(p));
  }

  hasAll(permissions: readonly string[]): boolean {
    return permissions.every((p) => this.has(p));
  }

  private isFullAccess(): boolean {
    return this.fullAccessRoles.some((role) => this.keycloakService.hasRole(role));
  }

  private hasPermissionViaRole(permission: string): boolean {
    const roles = Object.keys(APP_ROLE_PERMISSIONS) as AppRole[];
    return roles.some(
      (role) =>
        this.keycloakService.hasRole(role) &&
        (APP_ROLE_PERMISSIONS[role] as readonly string[]).includes(permission),
    );
  }
}
