import { TestBed } from '@angular/core/testing';
import { AppShellModule } from '../../app-shell.module';
import { provideSharedTesting } from '@shared/testing/shared-test.providers';
import { describe, expect, it } from 'vitest';
import { APP_MODULES } from '../config/app-modules.config';
import { ModuleRailComponent } from './module-rail.component';

describe('ModuleRailComponent', () => {
  it('mỗi module một liên kết có nhãn; module đang chọn có aria-current', () => {
    TestBed.configureTestingModule({
      imports: [AppShellModule],
      providers: provideSharedTesting(),
    });
    const f = TestBed.createComponent(ModuleRailComponent);
    f.componentRef.setInput('modules', APP_MODULES);
    f.componentRef.setInput('activeId', 'tradeBot');
    f.detectChanges();
    const links = f.nativeElement.querySelectorAll('a.rail__item');
    expect(links.length).toBe(APP_MODULES.length);
    expect(links[0].getAttribute('aria-current')).toBe('true');
    expect(links[0].textContent).toContain('tradeBot.nav.module');
  });
});
