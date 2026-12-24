import { TestBed } from '@angular/core/testing';
import { SharedModule } from '@shared/shared.module';
import { provideSharedTesting } from '@shared/testing/shared-test.providers';
import { describe, expect, it, vi } from 'vitest';
import { AudioPlayerComponent } from './audio-player.component';

describe('AudioPlayerComponent', () => {
  it('phát đúng nguồn, nêu tên và báo khi đóng', async () => {
    await TestBed.configureTestingModule({ imports: [SharedModule], providers: provideSharedTesting() }).compileComponents();
    const fixture = TestBed.createComponent(AudioPlayerComponent);
    fixture.componentRef.setInput('src', 'data:audio/mpeg;base64,');
    fixture.componentRef.setInput('title', 'Chương 1');
    const closed = vi.fn();
    fixture.componentInstance.closed.subscribe(closed);
    fixture.detectChanges();

    const host = fixture.nativeElement as HTMLElement;
    expect(host.querySelector('audio')?.getAttribute('src')).toBe('data:audio/mpeg;base64,');
    expect(host.querySelector('audio')?.getAttribute('aria-label')).toBe('Chương 1');
    expect(host.textContent).toContain('Chương 1');
    host.querySelector<HTMLButtonElement>('app-button button')?.click();
    expect(closed).toHaveBeenCalled();
  });
});
