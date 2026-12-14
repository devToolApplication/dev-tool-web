import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { PermissionService } from '@core/auth/permission.service';
import { ConfirmDialogService } from '@shared/ui/overlay/confirm-dialog/confirm-dialog.service';
import { ServiceTargetsApiService } from '../../api/service-targets-api.service';
import { JobSchedulerModule } from '../../job-scheduler.module';
import type { ServiceTargetRow } from '../../models/service-target.model';
import { ServiceTargetsPage } from './service-targets.page';

const row = (code: string, over: Partial<ServiceTargetRow> = {}): ServiceTargetRow => ({
  code, name: `Svc ${code}`, description: '', baseUrl: `http://${code}:8080`, authType: 'NONE', secretCode: null, enabled: true,
  defaultTimeoutMs: 30000, defaultHeaders: {}, healthPath: '/h', jobCount: null, ...over,
});

function setup(perms: string[], confirmResult = true) {
  TestBed.resetTestingModule();
  const api = {
    search: vi.fn().mockReturnValue(of({ items: [row('a'), row('b', { enabled: false, authType: 'SECRET_REF', secretCode: 's' })], page: 0, size: 10, totalElements: 2, totalPages: 1, counts: null })),
    check: vi.fn().mockReturnValue(of({ ok: true, status: 200, latencyMs: 12, error: null })),
    remove: vi.fn().mockReturnValue(of(null)),
  };
  const confirm = { confirm: vi.fn().mockResolvedValue(confirmResult) };
  TestBed.configureTestingModule({
    imports: [JobSchedulerModule],
    providers: [
      provideRouter([]),
      { provide: PermissionService, useValue: { has: (p: string) => perms.includes(p) } },
      { provide: ServiceTargetsApiService, useValue: api },
      { provide: ConfirmDialogService, useValue: confirm },
    ],
  });
  const f = TestBed.createComponent(ServiceTargetsPage);
  f.detectChanges();
  return { f, el: f.nativeElement as HTMLElement, api, confirm };
}

const labels = (el: HTMLElement) => Array.from(el.querySelectorAll('app-button')).map((b) => (b.textContent ?? '').trim());
const ADMIN = ['JOB_SCHEDULER_READ', 'JOB_SCHEDULER_RUN', 'JOB_SCHEDULER_WRITE'];

describe('ServiceTargetsPage', () => {
  it('hiện 3 thẻ KPI: tổng, đang bật, lỗi kết nối', () => {
    const { el } = setup(ADMIN);
    const cards = el.querySelectorAll('js-service-targets-kpis [role=listitem]');
    expect(cards).toHaveLength(3);
    expect(cards[0].textContent).toContain('2');
    expect(cards[1].textContent).toContain('1');
    expect(cards[2].textContent).toContain('0');
  });

  it('ADMIN thấy Thêm, Sửa, Xóa và Kiểm tra', () => {
    const { el } = setup(ADMIN);
    const text = labels(el).join('|');
    expect(text).toContain('Thêm service');
    expect(text).toContain('Sửa');
    expect(text).toContain('Xóa');
    expect(text).toContain('Kiểm tra');
  });

  it('thiếu JOB_SCHEDULER_WRITE thì ẩn Thêm/Sửa/Xóa', () => {
    const { el } = setup(['JOB_SCHEDULER_READ', 'JOB_SCHEDULER_RUN']);
    const text = labels(el).join('|');
    expect(text).not.toContain('Thêm service');
    expect(text).not.toContain('Sửa');
    expect(text).not.toContain('Xóa');
    expect(text).toContain('Kiểm tra');
  });

  it('thiếu JOB_SCHEDULER_RUN thì ẩn Kiểm tra', () => {
    const { el } = setup(['JOB_SCHEDULER_READ']);
    expect(labels(el).join('|')).not.toContain('Kiểm tra');
  });

  it('bấm Xóa mở confirm dialog rồi gọi remove', async () => {
    const { el, api, confirm } = setup(ADMIN);
    const del = Array.from(el.querySelectorAll('app-button')).find((b) => (b.textContent ?? '').includes('Xóa')) as HTMLElement;
    (del.querySelector('button') as HTMLButtonElement).click();
    await Promise.resolve();
    await Promise.resolve();
    expect(confirm.confirm).toHaveBeenCalledOnce();
    expect(api.remove).toHaveBeenCalledWith('a');
  });

  it('huỷ confirm thì không xóa', async () => {
    const { el, api } = setup(ADMIN, false);
    const del = Array.from(el.querySelectorAll('app-button')).find((b) => (b.textContent ?? '').includes('Xóa')) as HTMLElement;
    (del.querySelector('button') as HTMLButtonElement).click();
    await Promise.resolve();
    await Promise.resolve();
    expect(api.remove).not.toHaveBeenCalled();
  });
});
