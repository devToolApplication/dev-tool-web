import { ApplicationRef, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ThemeService } from '@core/theme/theme.service';
import { SharedModule } from '@shared/shared.module';
import { provideSharedTesting } from '@shared/testing/shared-test.providers';
import { beforeEach, describe, expect, it, vi } from 'vitest';

function fakeAdapter(callbacks: PriceChartCallbacks) {
  return {
    callbacks,
    applyPalette: vi.fn(),
    setBars: vi.fn(),
    setMarkers: vi.fn(),
    setLines: vi.fn(),
    setBands: vi.fn(),
    setOverlays: vi.fn(),
    setVerticals: vi.fn(),
    setSubPanes: vi.fn(),
    setUtc: vi.fn(),
    setHeight: vi.fn(),
    destroy: vi.fn(),
  };
}

const adapterMock = { instances: [] as ReturnType<typeof fakeAdapter>[] };

import { PRICE_CHART_ADAPTER_FACTORY, PriceChartComponent } from './price-chart.component';
import type { PriceChartCallbacks } from './lightweight-price-chart.adapter';

describe('PriceChartComponent', () => {
  const mode = signal<'light' | 'dark'>('light');

  beforeEach(() => {
    adapterMock.instances.length = 0;
    mode.set('light');
    document.documentElement.style.setProperty('--app-chart-bg', '#ffffff');
    TestBed.configureTestingModule({
      imports: [SharedModule],
      providers: [
        ...provideSharedTesting(),
        { provide: ThemeService, useValue: { mode } },
        {
          provide: PRICE_CHART_ADAPTER_FACTORY,
          useValue: (_el: HTMLElement, _p: unknown, cb: PriceChartCallbacks) => {
            const a = fakeAdapter(cb);
            adapterMock.instances.push(a);
            return a;
          },
        },
      ],
    });
  });

  it('đổi theme sang tối → adapter.applyPalette nhận màu nền chart tối', () => {
    const f = TestBed.createComponent(PriceChartComponent);
    f.detectChanges();
    TestBed.inject(ApplicationRef).tick();
    f.detectChanges();
    TestBed.inject(ApplicationRef).tick();
    const adapter = adapterMock.instances[0];
    expect(adapter).toBeDefined();
    adapter.applyPalette.mockClear();
    document.documentElement.style.setProperty('--app-chart-bg', '#0b1220');
    mode.set('dark');
    f.detectChanges();
    expect(adapter.applyPalette).toHaveBeenCalledWith(expect.objectContaining({ bg: '#0b1220' }));
  });

  it('bấm marker (adapter gọi callback) → phát markerClick với id', () => {
    const f = TestBed.createComponent(PriceChartComponent);
    const ids: string[] = [];
    f.componentInstance.markerClick.subscribe((id) => ids.push(id));
    f.detectChanges();
    TestBed.inject(ApplicationRef).tick();
    adapterMock.instances[0].callbacks.onMarkerClick('m1');
    expect(ids).toEqual(['m1']);
  });

  it('rỗng → hiện trạng thái rỗng; huỷ component → adapter.destroy', () => {
    const f = TestBed.createComponent(PriceChartComponent);
    f.detectChanges();
    TestBed.inject(ApplicationRef).tick();
    expect(f.nativeElement.querySelector('[role=status]')).not.toBeNull();
    f.destroy();
    expect(adapterMock.instances[0].destroy).toHaveBeenCalled();
  });

  it('component không import lightweight-charts (kiểu thư viện không lọt ra)', async () => {
    const src = await import('node:fs').then((fs) => fs.readFileSync('src/app/shared/ui/patterns/price-chart/price-chart.component.ts', 'utf8'));
    expect(src).not.toMatch(/from 'lightweight-charts'/);
  });
});
