import { DOCUMENT } from '@angular/common';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it, vi } from 'vitest';
import { ViewportService } from './viewport.service';

describe('ViewportService', () => {
  it('tracks tablet and desktop breakpoints from matchMedia', () => {
    const listeners = new Map<string, (event: MediaQueryListEvent) => void>();
    const states = new Map<string, boolean>([
      ['(min-width: 768px)', false],
      ['(min-width: 1280px)', false],
    ]);
    const defaultView = {
      matchMedia: vi.fn((query: string) => ({
        matches: states.get(query) ?? false,
        media: query,
        addEventListener: (_type: string, listener: (event: MediaQueryListEvent) => void) => listeners.set(query, listener),
        removeEventListener: vi.fn(),
      })),
    };
    TestBed.configureTestingModule({
      providers: [ViewportService, { provide: DOCUMENT, useValue: { defaultView } }],
    });
    const viewport = TestBed.inject(ViewportService);

    expect(viewport.isTabletUp()).toBe(false);
    expect(viewport.isDesktop()).toBe(false);
    expect(defaultView.matchMedia).toHaveBeenCalledWith('(min-width: 768px)');
    expect(defaultView.matchMedia).toHaveBeenCalledWith('(min-width: 1280px)');

    states.set('(min-width: 768px)', true);
    listeners.get('(min-width: 768px)')?.({ matches: true } as MediaQueryListEvent);
    states.set('(min-width: 1280px)', true);
    listeners.get('(min-width: 1280px)')?.({ matches: true } as MediaQueryListEvent);

    expect(viewport.isTabletUp()).toBe(true);
    expect(viewport.isDesktop()).toBe(true);
  });
});
