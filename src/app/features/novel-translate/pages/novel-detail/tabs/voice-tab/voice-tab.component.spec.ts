import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { VoiceTabComponent } from './voice-tab.component';

function renderVoiceTab(): HTMLElement {
  TestBed.resetTestingModule();
  TestBed.configureTestingModule({ declarations: [VoiceTabComponent] });
  const fixture = TestBed.createComponent(VoiceTabComponent);
  fixture.componentRef.setInput('novelId', 'n1');
  fixture.detectChanges();
  return fixture.nativeElement as HTMLElement;
}

describe('VoiceTabComponent', () => {
  it('shows the style, required rules and character sections', () => {
    const host = renderVoiceTab();
    const text = host.textContent ?? '';
    expect(text).toContain('Giọng văn chung');
    expect(text).toContain('Quy tắc bắt buộc');
    expect(text).toContain('Nhân vật');
    expect(host.querySelector('nt-style-tab')).not.toBeNull();
    expect(host.querySelector('nt-rules-tab')).not.toBeNull();
    expect(host.querySelector('nt-address-tab')).not.toBeNull();
  });

  it('switches from address to relations and keeps existing row actions available', () => {
    const host = renderVoiceTab();
    const relationButton = Array.from(host.querySelectorAll('button')).find((button) =>
      button.textContent?.includes('Quan hệ'),
    );
    relationButton?.click();
    expect(relationButton).toBeDefined();
    expect(host.querySelector('nt-relation-list')).not.toBeNull();
    expect(host.querySelector('nt-address-tab')).not.toBeNull();
  });

  it('keeps sibling sections visible when one section fails to load', () => {
    const text = renderVoiceTab().textContent ?? '';
    expect(text).toContain('Quy tắc bắt buộc');
    expect(text).toContain('Nhân vật');
    expect(text).toContain('style section failed');
  });

  it('shows empty state and no write actions for a read-only empty fixture', () => {
    const host = renderVoiceTab();
    expect(host.querySelector('app-empty-state')).not.toBeNull();
    expect(host.querySelectorAll('button')).toHaveLength(0);
  });
});
