import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { PermissionService } from '@core/auth/permission.service';
import { AppShellModule } from '../../app-shell.module';
import { provideSharedTesting } from '@shared/testing/shared-test.providers';
import { beforeEach, describe, expect, it } from 'vitest';
import type { AppModule } from '../config/app-modules.config';
import { APP_MODULES } from '../config/app-modules.config';
import { MenuBadgeService } from '../menu-badge.service';
import { NAV_COLLAPSED_KEY, NavGroupsComponent } from './nav-groups.component';

const item = (id: string, perm: 'TRADE_BOT_READ' | 'TRADE_BOT_RUNTIME_OPERATE' = 'TRADE_BOT_READ', enabled = true) => ({
  id: `tb.${id}`,
  label: `label.${id}`,
  icon: 'flow' as const,
  route: `/trade-bot/${id}`,
  permissions: [perm],
  enabled,
});

const module: AppModule = {
  id: 'tb',
  label: 'Trade Bot',
  icon: 'trend',
  rootRoute: '/trade-bot',
  groups: [
    { id: 'pinned', label: 'g.pinned', collapsible: true, items: [item('setups'), item('discussions')] },
    { id: 'system', label: 'g.system', collapsible: true, items: [item('instruments'), item('operations', 'TRADE_BOT_RUNTIME_OPERATE'), item('aiJobs')] },
    { id: 'off', label: 'g.off', collapsible: true, items: [item('hidden', 'TRADE_BOT_READ', false)] },
  ],
};

function setup(allowed: string[], selectedModule: AppModule = module) {
  localStorage.removeItem(NAV_COLLAPSED_KEY);
  TestBed.configureTestingModule({
    imports: [AppShellModule],
    providers: [
      ...provideSharedTesting(),
      provideRouter([{ path: '**', children: [] }]),
      { provide: PermissionService, useValue: { has: (p: string) => allowed.includes(p) } },
    ],
  });
  const f = TestBed.createComponent(NavGroupsComponent);
  f.componentRef.setInput('module', selectedModule);
  f.detectChanges();
  return f;
}

const labels = (el: HTMLElement) => Array.from(el.querySelectorAll('.nav__label')).map((e) => e.textContent?.trim());

describe('NavGroupsComponent', () => {
  beforeEach(() => TestBed.resetTestingModule());

  it('VIEWER không thấy operations; nhóm HỆ THỐNG còn instruments và aiJobs', () => {
    const f = setup(['TRADE_BOT_READ']);
    expect(labels(f.nativeElement)).toEqual(['label.setups', 'label.discussions', 'label.instruments', 'label.aiJobs']);
  });

  it('nhóm mà mọi mục enabled:false thì không render tiêu đề', () => {
    const f = setup(['TRADE_BOT_READ']);
    const titles = Array.from(f.nativeElement.querySelectorAll('.nav__group-title')).map((e) => (e as HTMLElement).textContent);
    expect(titles.join('')).not.toContain('g.off');
  });

  it('không quyền nào → không có nhóm nào', () => {
    const f = setup([]);
    expect(f.nativeElement.querySelector('.nav__group')).toBeNull();
  });

  it('gập nhóm lưu id vào localStorage', () => {
    const f = setup(['TRADE_BOT_READ']);
    (f.nativeElement.querySelector('.nav__group-title') as HTMLElement).click();
    f.detectChanges();
    expect(JSON.parse(localStorage.getItem(NAV_COLLAPSED_KEY) ?? '[]')).toEqual(['pinned']);
    expect(labels(f.nativeElement)).toEqual(['label.instruments', 'label.aiJobs']);
  });

  it('route hiện tại → aria-current="page" và nhóm chứa nó không gập được', async () => {
    const f = setup(['TRADE_BOT_READ']);
    await TestBed.inject(Router).navigateByUrl('/trade-bot/discussions');
    f.detectChanges();
    const current = f.nativeElement.querySelector('[aria-current=page]') as HTMLElement;
    expect(current.textContent).toContain('label.discussions');
    (f.nativeElement.querySelector('.nav__group-title') as HTMLElement).click();
    f.detectChanges();
    expect(labels(f.nativeElement)).toContain('label.discussions');
  });

  it('badge: 3 → hiện "3"; 0 → không render', () => {
    const withBadge: AppModule = {
      ...module,
      groups: [{ ...module.groups[0], items: [{ ...item('discussions'), badgeSource: 'x' }] }],
    };
    const f = setup(['TRADE_BOT_READ']);
    const count = signal<number | null>(3);
    TestBed.inject(MenuBadgeService).register('x', count);
    f.componentRef.setInput('module', withBadge);
    f.detectChanges();
    expect(f.nativeElement.querySelector('.nav__badge')?.textContent).toContain('3');
    count.set(0);
    f.detectChanges();
    expect(f.nativeElement.querySelector('.nav__badge')).toBeNull();
  });

  it('provider accounts appears only with AI_SDK_ACCOUNT_MANAGE', () => {
    const aiAgent = APP_MODULES.find((entry) => entry.id === 'aiAgent');
    expect(aiAgent).toBeDefined();
    if (!aiAgent) return;
    const granted = setup(['AI_SDK_ACCOUNT_MANAGE'], aiAgent);
    expect(labels(granted.nativeElement)).toContain('aiAgent.nav.providerAccounts');
    TestBed.resetTestingModule();
    const denied = setup([], aiAgent);
    expect(labels(denied.nativeElement)).not.toContain('aiAgent.nav.providerAccounts');
  });

  it('nhóm gập sẵn: ẩn mục, hiện tổng badge trên tiêu đề; mở ra thì nhớ lại', () => {
    const closed: AppModule = {
      ...module,
      groups: [
        module.groups[0],
        { ...module.groups[1], defaultClosed: true, items: [{ ...item('aiJobs'), badgeSource: 'y', badgeTone: 'ai' as const }] },
      ],
    };
    const f = setup(['TRADE_BOT_READ']);
    TestBed.inject(MenuBadgeService).register('y', signal<number | null>(2));
    f.componentRef.setInput('module', closed);
    f.detectChanges();
    const el = f.nativeElement as HTMLElement;
    expect(labels(el)).toEqual(['label.setups', 'label.discussions']);
    const title = el.querySelectorAll<HTMLElement>('.nav__group-title')[1];
    expect(title.querySelector('.nav__badge--ai')?.textContent?.trim()).toBe('2');
    title.click();
    f.detectChanges();
    expect(labels(el)).toContain('label.aiJobs');
    expect(title.querySelector('.nav__badge')).toBeNull();
    expect(JSON.parse(localStorage.getItem(NAV_COLLAPSED_KEY) ?? '[]')).toEqual(['system']);
  });
});
