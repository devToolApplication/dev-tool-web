import { convertToParamMap, ActivatedRoute, Router } from '@angular/router';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it, vi } from 'vitest';
import { I18nService } from '@core/i18n/i18n.service';
import { ConfirmDialogService } from '@shared/ui/overlay/confirm-dialog/confirm-dialog.service';
import { CredentialsStore } from '../../stores/credentials.store';
import { CredentialsPage } from './credentials.page';

describe('CredentialsPage', () => {
  const store = { load: vi.fn(), remove: vi.fn() };
  const router = { navigate: vi.fn() };
  const route = { snapshot: { queryParamMap: convertToParamMap({ view: 'cred-1' }) } };

  const create = () => {
    TestBed.configureTestingModule({ providers: [
      { provide: CredentialsStore, useValue: store },
      { provide: Router, useValue: router },
      { provide: ActivatedRoute, useValue: route },
      { provide: I18nService, useValue: { t: (key: string) => key, language: () => 'en' } },
      { provide: ConfirmDialogService, useValue: { confirm: vi.fn() } },
    ] });
    TestBed.overrideComponent(CredentialsPage, { set: { template: '' } });
    return TestBed.createComponent(CredentialsPage).componentInstance as unknown as {
      viewId(): string | null;
      closeView(): void;
    };
  };

  it('opens the entry named by ?view=', () => {
    expect(create().viewId()).toBe('cred-1');
  });

  it('closing the drawer removes view from the URL', () => {
    create().closeView();
    expect(router.navigate).toHaveBeenCalledWith([], {
      relativeTo: route,
      queryParams: { view: null },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  });
});
