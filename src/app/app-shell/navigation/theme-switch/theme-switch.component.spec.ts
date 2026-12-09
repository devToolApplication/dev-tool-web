import { TestBed } from '@angular/core/testing';
import { ThemeService } from '@core/theme/theme.service';
import { AppShellModule } from '../../app-shell.module';
import { provideSharedTesting } from '@shared/testing/shared-test.providers';
import { describe, expect, it, vi } from 'vitest';
import { signal } from '@angular/core';
import { ThemeSwitchComponent } from './theme-switch.component';

describe('ThemeSwitchComponent', () => {
  it('bấm Tối → setMode("dark") và nút Tối aria-pressed', () => {
    const mode = signal<'light' | 'dark'>('light');
    const setMode = vi.fn((m: 'light' | 'dark') => mode.set(m));
    TestBed.configureTestingModule({
      imports: [AppShellModule],
      providers: [...provideSharedTesting(), { provide: ThemeService, useValue: { mode, setMode } }],
    });
    const f = TestBed.createComponent(ThemeSwitchComponent);
    f.detectChanges();
    const buttons = f.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>;
    buttons[1].click();
    f.detectChanges();
    expect(setMode).toHaveBeenCalledWith('dark');
    expect(buttons[1].getAttribute('aria-pressed')).toBe('true');
    expect(buttons[0].getAttribute('aria-pressed')).toBe('false');
  });
});
