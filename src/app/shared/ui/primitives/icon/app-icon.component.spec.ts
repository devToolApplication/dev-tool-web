import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { AppIconComponent } from './app-icon.component';
import { APP_ICON_PATHS } from './app-icon.icons';

describe('AppIconComponent', () => {
  it('vẽ path theo tên và ẩn khỏi trình đọc màn hình', () => {
    TestBed.configureTestingModule({ declarations: [AppIconComponent] });
    const f = TestBed.createComponent(AppIconComponent);
    f.componentRef.setInput('name', 'search');
    f.detectChanges();
    const svg = f.nativeElement.querySelector('svg');
    expect(svg.getAttribute('aria-hidden')).toBe('true');
    expect(svg.getAttribute('stroke-width')).toBe('1.8');
    expect(f.nativeElement.querySelector('path').getAttribute('d')).toBe(APP_ICON_PATHS['search']);
  });

  it('mọi icon đều có path', () => {
    for (const d of Object.values(APP_ICON_PATHS)) expect(d.length).toBeGreaterThan(5);
  });
});
