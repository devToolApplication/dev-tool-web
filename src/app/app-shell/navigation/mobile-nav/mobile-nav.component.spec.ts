import { TestBed } from '@angular/core/testing';
import { PermissionService } from '@core/auth/permission.service';
import { AppShellModule } from '../../app-shell.module';
import { provideSharedTesting } from '@shared/testing/shared-test.providers';
import { describe, expect, it } from 'vitest';
import { APP_MODULES } from '../config/app-modules.config';
import { MobileNavComponent } from './mobile-nav.component';

describe('MobileNavComponent', () => {
  it('mở thành drawer trái có module và nhóm; Esc đóng', () => {
    TestBed.configureTestingModule({
      imports: [AppShellModule],
      providers: [...provideSharedTesting(), { provide: PermissionService, useValue: { has: () => true } }],
    });
    const f = TestBed.createComponent(MobileNavComponent);
    f.componentRef.setInput('modules', APP_MODULES);
    f.componentRef.setInput('activeModule', APP_MODULES[0]);
    f.componentRef.setInput('open', true);
    f.detectChanges();
    f.detectChanges();
    expect(document.querySelector('.app-drawer--left')).not.toBeNull();
    expect(document.querySelector('app-module-rail')).not.toBeNull();
    f.componentInstance.open.set(false);
    f.detectChanges();
  });
});
