import { TestBed } from '@angular/core/testing';
import { describe, expect, it, vi } from 'vitest';
import { provideSharedTesting } from '@shared/testing/shared-test.providers';
import { AppShellModule } from '../../app-shell.module';
import type { NotificationItem } from '@core/notifications/notification.model';
import { NotificationHistoryComponent } from './notification-history.component';

const row = (id: string, createdAt: Date | null, severity: NotificationItem['severity'] = 'success', link: string | null = null): NotificationItem => ({
  id, source: 's', type: 't', resource: { kind: 'k', id }, severity, titleKey: 'notification.translation.finished', params: { chapter: '12' }, link, createdAt, read: false,
});

describe('NotificationHistoryComponent', () => {
  it('groups rows by local day and puts undated notices last', () => {
    TestBed.configureTestingModule({ imports: [AppShellModule], providers: provideSharedTesting() });
    const fixture = TestBed.createComponent(NotificationHistoryComponent);
    const today = new Date();
    const yesterday = new Date(today);
    yesterday.setDate(today.getDate() - 1);
    fixture.componentRef.setInput('rows', [row('a', today), row('b', yesterday), row('c', null)]);
    fixture.detectChanges();
    expect(fixture.componentInstance.groups().map((group) => group.label)).toEqual([
      'notification.day.today', 'notification.day.yesterday', null,
    ]);
  });

  it('maps four severity values to distinct icons and accessible labels', () => {
    TestBed.configureTestingModule({ imports: [AppShellModule], providers: provideSharedTesting() });
    const fixture = TestBed.createComponent(NotificationHistoryComponent);
    expect(['success', 'info', 'warning', 'error'].map((severity) => fixture.componentInstance.icon(severity as 'success' | 'info' | 'error' | 'warning'))).toEqual([
      'pi pi-check', 'pi pi-info-circle', 'pi pi-exclamation-triangle', 'pi pi-times',
    ]);
    expect(fixture.componentInstance.severityLabel('warning')).toBe('notification.severity.warning');
  });

  it('shows only known novel titles and emits picked rows', () => {
    TestBed.configureTestingModule({ imports: [AppShellModule], providers: provideSharedTesting() });
    const fixture = TestBed.createComponent(NotificationHistoryComponent);
    const novel = row('a', new Date(), 'success', '/novel-translate/novels/n1');
    fixture.componentRef.setInput('rows', [novel, row('b', new Date(), 'info', '/trade-bot/runs/1')]);
    fixture.componentRef.setInput('novelTitles', new Map([['n1', 'Novel one']]));
    const picked = vi.fn();
    fixture.componentInstance.picked.subscribe(picked);
    fixture.detectChanges();
    expect(fixture.componentInstance.titleFor(novel)).toBe('Novel one');
    expect(fixture.componentInstance.titleFor(fixture.componentInstance.rows()[1])).toBeNull();
    (fixture.nativeElement as HTMLElement).querySelector('button')?.click();
    expect(picked).toHaveBeenCalledWith(novel);
  });
});
