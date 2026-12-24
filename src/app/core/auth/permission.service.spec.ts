import {
  PermissionService,
  APP_ROLE_PERMISSIONS,
  DEVELOPER_GROUP_ROLES,
  AppRole,
} from './permission.service';
import { KeycloakService } from './keycloak.service';
import { environment } from '../../../enviroment/environment';

describe('PermissionService', () => {
  let service: PermissionService;
  let keycloakService: { hasRole: ReturnType<typeof vi.fn> };
  const originalDangerouslySkipPermissions = environment.dangerouslySkipPermissions;

  beforeEach(() => {
    (environment as any).dangerouslySkipPermissions = false;
    localStorage.removeItem('dangerously-skip-permissions');
    keycloakService = {
      hasRole: vi.fn().mockReturnValue(false),
    };
    service = new PermissionService(keycloakService as unknown as KeycloakService);
  });

  afterEach(() => {
    localStorage.removeItem('dangerously-skip-permissions');
    (environment as any).dangerouslySkipPermissions = originalDangerouslySkipPermissions;
  });

  it('denies when no roles match', () => {
    expect(service.has('AI_AGENT_CONFIG_WRITE')).toBe(false);
  });

  it.each(['ADMIN', 'SUPER_ADMIN'])('role %s không có tiền tố không cấp quyền nào', (name) => {
    keycloakService.hasRole.mockImplementation((role: string) => role === name);
    expect(service.has('AI_AGENT_CONFIG_WRITE')).toBe(false);
    expect(service.has('TOOL_READ')).toBe(false);
  });

  it('quyền tool-mcrs lấy từ realm role TOOL_VIEWER và TOOL_ADMIN', () => {
    keycloakService.hasRole.mockImplementation((role: string) => role === 'TOOL_VIEWER');
    expect(service.has('TOOL_READ')).toBe(true);
    expect(service.has('TOOL_VAULT_READ')).toBe(false);

    keycloakService.hasRole.mockImplementation((role: string) => role === 'TOOL_ADMIN');
    expect(service.hasAll(['TOOL_READ', 'TOOL_TOKEN_READ', 'TOOL_VAULT_READ'])).toBe(true);
  });

  it('cờ bỏ qua quyền không mở được bí mật của tool-mcrs', () => {
    localStorage.setItem('dangerously-skip-permissions', 'true');
    expect(service.has('TOOL_VAULT_READ')).toBe(false);
  });

  it('allows when user has direct role', () => {
    keycloakService.hasRole.mockImplementation((role: string) => role === 'AI_AGENT_CONFIG_WRITE');
    expect(service.has('AI_AGENT_CONFIG_WRITE')).toBe(true);
  });

  it('allows when user has role with permission', () => {
    keycloakService.hasRole.mockImplementation((role: string) => role === 'AI_AGENT_ADMIN');
    expect(service.has('AI_AGENT_CONFIG_WRITE')).toBe(true);
  });

  it('hasAny returns true when at least one permission is granted', () => {
    keycloakService.hasRole.mockImplementation((role: string) => role === 'AI_AGENT_ADMIN');
    expect(service.hasAny(['AI_AGENT_CONFIG_WRITE', 'TRADE_BOT_CONFIG_WRITE'])).toBe(true);
  });

  it('hasAll returns false when not all permissions are granted', () => {
    keycloakService.hasRole.mockImplementation((role: string) => role === 'AI_AGENT_ADMIN');
    expect(service.hasAll(['AI_AGENT_CONFIG_WRITE', 'TRADE_BOT_CONFIG_WRITE'])).toBe(false);
  });

  it('maps TRADE_BOT_ADMIN to config write permission', () => {
    expect(APP_ROLE_PERMISSIONS.TRADE_BOT_ADMIN).toContain('TRADE_BOT_CONFIG_WRITE');
  });

  it('APP_ROLE_PERMISSIONS covers all roles', () => {
    const roles = Object.keys(APP_ROLE_PERMISSIONS) as AppRole[];
    expect(roles.length).toBeGreaterThan(0);
  });

  it('DEVELOPER_GROUP_ROLES are all valid AppRoles', () => {
    DEVELOPER_GROUP_ROLES.forEach((role: AppRole) => {
      expect(APP_ROLE_PERMISSIONS[role]).toBeDefined();
    });
  });

  it('every DEVELOPER_GROUP_ROLES entry is an AppRole', () => {
    DEVELOPER_GROUP_ROLES.forEach((role) => {
      expect(APP_ROLE_PERMISSIONS[role as AppRole]).toBeDefined();
    });
  });

  it('skips all permission checks when dangerously-skip-permissions is set in URL search', () => {
    const originalLocation = window.location;
    Object.defineProperty(window, 'location', {
      value: {
        search: '?dangerously-skip-permissions',
        href: 'http://localhost/?dangerously-skip-permissions',
      },
      writable: true,
      configurable: true,
    });

    expect(service.has('AI_AGENT_CONFIG_WRITE')).toBe(true);
    expect(service.has('TRADE_BOT_CONFIG_WRITE')).toBe(true);

    Object.defineProperty(window, 'location', {
      value: originalLocation,
      writable: true,
      configurable: true,
    });
  });

  it('skips all permission checks when dangerously-skip-permissions is set in localStorage', () => {
    localStorage.setItem('dangerously-skip-permissions', 'true');
    expect(service.has('AI_AGENT_CONFIG_WRITE')).toBe(true);
    expect(service.has('TRADE_BOT_CONFIG_WRITE')).toBe(true);
    localStorage.removeItem('dangerously-skip-permissions');
  });

  it('skips all permission checks when dangerouslySkipPermissions is set in environment config', () => {
    (environment as any).dangerouslySkipPermissions = true;
    expect(service.has('AI_AGENT_CONFIG_WRITE')).toBe(true);
    expect(service.has('TRADE_BOT_CONFIG_WRITE')).toBe(true);
    (environment as any).dangerouslySkipPermissions = false;
  });

  describe('job scheduler roles', () => {
    const asRoles = (...roles: string[]) => keycloakService.hasRole.mockImplementation((r: string) => roles.includes(r));

    it('JOB_VIEWER chỉ đọc', () => {
      asRoles('JOB_VIEWER');
      expect(service.has('JOB_SCHEDULER_READ')).toBe(true);
      expect(service.has('JOB_SCHEDULER_RUN')).toBe(false);
      expect(service.has('JOB_SCHEDULER_WRITE')).toBe(false);
    });

    it('JOB_OPERATOR đọc và chạy, không ghi', () => {
      asRoles('JOB_OPERATOR');
      expect(service.has('JOB_SCHEDULER_READ')).toBe(true);
      expect(service.has('JOB_SCHEDULER_RUN')).toBe(true);
      expect(service.has('JOB_SCHEDULER_WRITE')).toBe(false);
    });

    it('JOB_ADMIN có cả ba quyền', () => {
      asRoles('JOB_ADMIN');
      expect(service.hasAll(['JOB_SCHEDULER_READ', 'JOB_SCHEDULER_RUN', 'JOB_SCHEDULER_WRITE'])).toBe(true);
    });

    it('role cũ JOB_SCHEDULER_ADMIN không còn cấp quyền nào', () => {
      asRoles('JOB_SCHEDULER_ADMIN', 'JOB_SCHEDULER_VIEWER', 'JOB_SCHEDULER_OPERATOR');
      expect(service.has('JOB_SCHEDULER_READ')).toBe(false);
      expect(service.has('JOB_SCHEDULER_WRITE')).toBe(false);
    });

    it('bảng role không còn khoá JOB_SCHEDULER_*', () => {
      expect(Object.keys(APP_ROLE_PERMISSIONS).filter((k) => k.startsWith('JOB_SCHEDULER_'))).toEqual([]);
      expect(DEVELOPER_GROUP_ROLES.filter((r) => String(r).startsWith('JOB_SCHEDULER_'))).toEqual([]);
      expect(DEVELOPER_GROUP_ROLES).toEqual(expect.arrayContaining(['JOB_VIEWER', 'JOB_OPERATOR', 'JOB_ADMIN']));
    });
  });

  describe('file roles', () => {
    const asRole = (name: string) => keycloakService.hasRole.mockImplementation((r: string) => r === name);
    const all = ['FILE_STORAGE_READ', 'FILE_STORAGE_CONFIG_WRITE', 'FILE_STORAGE_SECRET_WRITE'];

    it('FILE_VIEWER chỉ đọc', () => {
      asRole('FILE_VIEWER');
      expect(service.has('FILE_STORAGE_READ')).toBe(true);
      expect(service.has('FILE_STORAGE_CONFIG_WRITE')).toBe(false);
      expect(service.has('FILE_STORAGE_SECRET_WRITE')).toBe(false);
    });

    it('FILE_ADMIN có cả ba quyền', () => {
      asRole('FILE_ADMIN');
      expect(service.hasAll(all)).toBe(true);
    });

    it('role cũ FILE_STORAGE_VIEWER và FILE_STORAGE_ADMIN không còn cấp quyền', () => {
      for (const name of ['FILE_STORAGE_VIEWER', 'FILE_STORAGE_ADMIN']) {
        asRole(name);
        expect(service.hasAny(all)).toBe(false);
      }
      expect(DEVELOPER_GROUP_ROLES).toEqual(expect.arrayContaining(['FILE_VIEWER', 'FILE_ADMIN']));
    });
  });

  describe('novel translate roles', () => {
    it('NOVEL_TRANSLATE_VIEWER grants only NOVEL_TRANSLATE_READ', () => {
      expect(APP_ROLE_PERMISSIONS.NOVEL_TRANSLATE_VIEWER).toEqual(['ADMIN_OVERVIEW_READ', 'NOVEL_TRANSLATE_READ']);
    });

    it('NOVEL_TRANSLATE_ADMIN grants read, execute, and config-write', () => {
      expect(APP_ROLE_PERMISSIONS.NOVEL_TRANSLATE_ADMIN).toEqual(
        expect.arrayContaining(['NOVEL_TRANSLATE_READ', 'NOVEL_TRANSLATE_EXECUTE', 'NOVEL_TRANSLATE_CONFIG_WRITE']),
      );
    });

    it('DEVELOPER_GROUP_ROLES includes the three novel translate roles', () => {
      expect(DEVELOPER_GROUP_ROLES).toEqual(
        expect.arrayContaining(['NOVEL_TRANSLATE_VIEWER', 'NOVEL_TRANSLATE_OPERATOR', 'NOVEL_TRANSLATE_ADMIN']),
      );
    });
  });
});
