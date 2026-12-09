import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { MenuBadgeService } from './menu-badge.service';

describe('MenuBadgeService', () => {
  it('count trước register là null, sau register theo signal', () => {
    const svc = TestBed.inject(MenuBadgeService);
    const count = svc.count('x');
    expect(count()).toBeNull();
    const source = signal<number | null>(3);
    svc.register('x', source);
    expect(count()).toBe(3);
    source.set(0);
    expect(count()).toBe(0);
  });
});
