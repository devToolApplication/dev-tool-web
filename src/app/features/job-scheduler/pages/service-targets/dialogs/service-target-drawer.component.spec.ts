import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { ServiceTargetsApiService } from '../../../api/service-targets-api.service';
import { SecretsApiService } from '../../../api/secrets-api.service';
import { JobSchedulerModule } from '../../../job-scheduler.module';
import type { ServiceTargetRow } from '../../../models/service-target.model';
import { ServiceTargetDrawerComponent } from './service-target-drawer.component';

const row: ServiceTargetRow = {
  code: 'trade-bot', name: 'Trade bot', description: '', baseUrl: 'http://trade-bot:8080', authType: 'NONE', secretCode: null,
  enabled: true, defaultTimeoutMs: 30000, defaultHeaders: {}, healthPath: '/actuator/health', jobCount: null,
};

function setup(code: string | null, api: Record<string, unknown> = {}) {
  TestBed.resetTestingModule();
  const services = {
    get: vi.fn().mockReturnValue(of(row)),
    create: vi.fn().mockReturnValue(of(row)),
    update: vi.fn().mockReturnValue(of(row)),
    check: vi.fn().mockReturnValue(of({ ok: true, status: 200, latencyMs: 15, error: null })),
    ...api,
  };
  TestBed.configureTestingModule({
    imports: [JobSchedulerModule],
    providers: [
      provideRouter([]),
      { provide: ServiceTargetsApiService, useValue: services },
      { provide: SecretsApiService, useValue: { options: () => of([{ code: 's1', name: 'Token', type: 'PLAINTEXT' }]) } },
    ],
  });
  const f = TestBed.createComponent(ServiceTargetDrawerComponent);
  f.componentRef.setInput('code', code);
  f.componentRef.setInput('open', true);
  f.detectChanges();
  const saved = vi.fn();
  f.componentInstance.saved.subscribe(saved);
  return { f, services, saved, comp: f.componentInstance as unknown as Record<string, any> };
}

const fill = (comp: Record<string, any>) => comp['form'].patchValue({ code: 'trade-bot', name: 'Trade bot', baseUrl: 'http://trade-bot:8080/', authType: 'NONE' });

describe('ServiceTargetDrawerComponent', () => {
  it('tạo mới: Lưu gọi create với baseUrl đã chuẩn hoá rồi phát saved', async () => {
    const { services, saved, comp } = setup(null);
    fill(comp);
    await comp['save']();
    expect(services['create']).toHaveBeenCalledWith(expect.objectContaining({ code: 'trade-bot', baseUrl: 'http://trade-bot:8080' }));
    expect(services['update']).not.toHaveBeenCalled();
    expect(saved).toHaveBeenCalledOnce();
  });

  it('sửa: nạp chi tiết, khoá code và Lưu gọi update(code)', async () => {
    const { services, saved, comp } = setup('trade-bot');
    expect(services['get']).toHaveBeenCalledWith('trade-bot');
    expect(comp['form'].controls.code.disabled).toBe(true);
    comp['form'].patchValue({ name: 'Mới' });
    await comp['save']();
    expect(services['update']).toHaveBeenCalledWith('trade-bot', expect.objectContaining({ name: 'Mới' }));
    expect(saved).toHaveBeenCalledOnce();
  });

  it('form không hợp lệ thì không gọi API', async () => {
    const { services, comp } = setup(null);
    await comp['save']();
    expect(services['create']).not.toHaveBeenCalled();
  });

  it.each([400, 409])('lỗi %i từ server hiện trên form và không đóng', async (status) => {
    const err = new HttpErrorResponse({ status, error: { errorMessage: 'Service already exists: trade-bot' } });
    const { saved, comp } = setup(null, { create: vi.fn().mockReturnValue(throwError(() => err)) });
    fill(comp);
    await comp['save']();
    expect(comp['serverError']()).toBe('Service already exists: trade-bot');
    expect(saved).not.toHaveBeenCalled();
  });

  it('Kiểm tra kết nối gọi check(code) và giữ kết quả trong drawer', async () => {
    const { services, comp } = setup('trade-bot');
    await comp['runCheck']();
    expect(services['check']).toHaveBeenCalledWith('trade-bot');
    expect(comp['checkResult']()).toMatchObject({ ok: true, status: 200 });
  });

  it('tạo mới chưa thể kiểm tra kết nối (chưa có code đã lưu)', () => {
    const { comp } = setup(null);
    expect(comp['canCheck']()).toBe(false);
  });
});
