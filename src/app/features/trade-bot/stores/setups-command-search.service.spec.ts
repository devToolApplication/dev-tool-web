import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { I18nService } from '@core/i18n/i18n.service';
import { CommandSearchService } from '../../../app-shell/navigation/command-search.service';
import { SetupsApiService } from '../api/setups-api.service';
import { AwaitingThreadsService } from './awaiting-threads.service';
import { SetupsCommandSearchService } from './setups-command-search.service';
import { SetupsStore } from './setups.store';

function setup() {
  TestBed.resetTestingModule();
  const counts = signal<{ awaitingAiThreads: number } | null>(null);
  const registerProvider = vi.fn();
  const badge = { set: vi.fn() };
  const search = vi.fn().mockReturnValue(of({ items: [{ code: 'S1', status: 'APPROVED' }] }));
  TestBed.configureTestingModule({
    providers: [
      SetupsCommandSearchService,
      { provide: SetupsStore, useValue: { counts } },
      { provide: SetupsApiService, useValue: { searchSetups: search } },
      { provide: I18nService, useValue: { t: (k: string) => k } },
      { provide: CommandSearchService, useValue: { registerProvider } },
      { provide: AwaitingThreadsService, useValue: badge },
    ],
  });
  TestBed.inject(SetupsCommandSearchService);
  return { counts, registerProvider, badge, search };
}

describe('SetupsCommandSearchService', () => {
  it('có số luồng chờ AI trong counts → đặt cho badge menu', () => {
    const { counts, badge } = setup();
    TestBed.tick();
    expect(badge.set).not.toHaveBeenCalled();
    counts.set({ awaitingAiThreads: 5 });
    TestBed.tick();
    expect(badge.set).toHaveBeenCalledWith(5);
  });

  it('đăng ký nguồn tìm nhanh; tìm theo q và đổi mỗi setup thành một mục', () => {
    const { registerProvider, search } = setup();
    expect(registerProvider).toHaveBeenCalledWith('tradeBot.setups', expect.any(Function));
    let items: { id: string; label: string }[] = [];
    registerProvider.mock.calls[0][1]('S').subscribe((r: { id: string; label: string }[]) => (items = r));
    expect(search).toHaveBeenCalledWith({ q: 'S', size: 8 });
    expect(items[0]).toMatchObject({ id: 'setup:S1', label: 'S1' });
  });
});
