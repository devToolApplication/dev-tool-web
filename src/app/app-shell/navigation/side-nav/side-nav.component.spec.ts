import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { PermissionService } from '@core/auth/permission.service';
import { provideSharedTesting } from '@shared/testing/shared-test.providers';
import { beforeEach, describe, expect, it } from 'vitest';
import { AppShellModule } from '../../app-shell.module';
import { APP_MODULES } from '../config/app-modules.config';
import { SideNavComponent } from './side-nav.component';

function setup(inputs: Record<string, unknown> = {}) {
  TestBed.configureTestingModule({
    imports: [AppShellModule],
    providers: [
      ...provideSharedTesting(),
      provideRouter([]),
      { provide: PermissionService, useValue: { has: () => true } },
    ],
  });
  const f = TestBed.createComponent(SideNavComponent);
  for (const [key, value] of Object.entries({ modules: APP_MODULES, ...inputs })) {
    f.componentRef.setInput(key, value);
  }
  f.detectChanges();
  return { f, el: f.nativeElement as HTMLElement };
}

const heads = (el: HTMLElement) => Array.from(el.querySelectorAll<HTMLElement>('.side__head'));
const open = (el: HTMLElement) => Array.from(el.querySelectorAll('.side__items'));

describe('SideNavComponent', () => {
  beforeEach(() => TestBed.resetTestingModule());

  it('xổ sẵn module đang đứng; bấm module khác thì chuyển, bấm lại thì đóng', () => {
    const { f, el } = setup({ activeId: 'novelTranslate' });
    expect(heads(el)).toHaveLength(APP_MODULES.length);
    expect(heads(el).map((h) => h.getAttribute('aria-expanded'))).toEqual(APP_MODULES.map((m) => String(m.id === 'novelTranslate')));
    heads(el)[0].click();
    f.detectChanges();
    expect(heads(el)[0].getAttribute('aria-expanded')).toBe('true');
    expect(open(el)).toHaveLength(1);
    heads(el)[0].click();
    f.detectChanges();
    expect(open(el)).toHaveLength(0);
  });

  it('thu gọn: module là liên kết có nhãn, mục con nằm trong bảng nổi', () => {
    const { el } = setup({ collapsed: true, activeId: 'tradeBot' });
    const first = heads(el)[0];
    expect(first.tagName).toBe('A');
    expect(first.getAttribute('aria-current')).toBe('true');
    expect(first.getAttribute('aria-label')).toBeTruthy();
    expect(el.querySelectorAll('.side__flyout')).toHaveLength(APP_MODULES.length);
  });

  it('nút thu gọn chỉ có khi được phép và phát collapseToggle', () => {
    const { f, el } = setup({ collapsible: true });
    let toggles = 0;
    f.componentInstance.collapseToggle.subscribe(() => toggles++);
    el.querySelector<HTMLElement>('.side__foot button')!.click();
    expect(toggles).toBe(1);
  });
});
