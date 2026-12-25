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
    const cards = el.querySelectorAll('app-stat-strip .stat');
    expect(cards).toHaveLength(3);
    expect(cards[0].textContent).toContain('2');
    expect(cards[1].textContent).toContain('1');
    expect(cards[2].textContent).toContain('0');
  });

  it('lọc trạng thái bằng chip và giữ keyword trong bộ lọc đầy đủ', () => {
    const { el, f, api } = setup(ADMIN);
    const root = el.querySelector('app-list-page') as HTMLElement;
    expect(root.querySelector('app-quick-filters')).not.toBeNull();
    expect(root.querySelector('app-filter-panel')).toBeNull();
    expect(root.textContent).toContain('Tất cả');
    expect(root.textContent).toContain('Đang bật');
    expect(root.textContent).toContain('Đã tắt');

    const component = f.componentInstance as unknown as {
      filters: Array<{ key: string }>;
      enabledValue(): string;
      onEnabledFilter(value: string): void;
      criteria(): { enabled: boolean | null };
    };
    expect(component.filters.map((filter) => filter.key)).toEqual(['keyword']);
    expect(component.enabledValue()).toBe('all');
    component.onEnabledFilter('off');
    f.detectChanges();
    expect(component.enabledValue()).toBe('off');
    expect(component.criteria().enabled).toBe(false);
    expect(api.search).toHaveBeenLastCalledWith(expect.objectContaining({ enabled: false }));
  });

  it('dải số liệu đánh dấu lỗi bằng tone danger', () => {
    const { f, api } = setup(ADMIN);
    api.check.mockReturnValueOnce(of({ ok: false, status: null, latencyMs: 0, error: 'offline' }));
    const component = f.componentInstance as unknown as { onRowAction(event: { id: string; row: ServiceTargetRow }): void };
    component.onRowAction({ id: 'check', row: row('a') });
    f.detectChanges();
    expect(f.nativeElement.querySelector('.stat__value--danger')).not.toBeNull();
  });

  it('ADMIN thấy Thêm, Sửa, Xóa và Kiểm tra', () => {
    const { el } = setup(ADMIN);
    expect(labels(el).join('|')).toContain('Thêm service');
    expect(el.querySelectorAll('app-table button[aria-label]')).toHaveLength(6);
  });

  it('thiếu JOB_SCHEDULER_WRITE thì ẩn Thêm/Sửa/Xóa', () => {
    const { el } = setup(['JOB_SCHEDULER_READ', 'JOB_SCHEDULER_RUN']);
    expect(labels(el).join('|')).not.toContain('Thêm service');
    expect(el.querySelectorAll('app-table button[aria-label]')).toHaveLength(2);
  });

  it('thiếu JOB_SCHEDULER_RUN thì ẩn Kiểm tra', () => {
    const { el } = setup(['JOB_SCHEDULER_READ']);
    expect(el.querySelectorAll('app-table button[aria-label]')).toHaveLength(0);
  });



  it('bấm Xóa mở confirm dialog rồi gọi remove', async () => {
    const { f, api, confirm } = setup(ADMIN);
    const component = f.componentInstance as unknown as { onDelete(value: ServiceTargetRow): Promise<void> };
    await component.onDelete(row('a'));
    expect(confirm.confirm).toHaveBeenCalledOnce();
    expect(api.remove).toHaveBeenCalledWith('a');
  });

  it('huỷ confirm thì không xóa', async () => {
    const { f, api } = setup(ADMIN, false);
    const component = f.componentInstance as unknown as { onDelete(value: ServiceTargetRow): Promise<void> };
    await component.onDelete(row('a'));
    expect(api.remove).not.toHaveBeenCalled();
  });
});
