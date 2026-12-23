import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { MenuBadgeService } from '../../../app-shell/navigation/menu-badge.service';
import { ThreadsApiService } from '../api/threads-api.service';
import { AwaitingThreadsService } from './awaiting-threads.service';

function setup(search: ReturnType<typeof vi.fn>) {
  TestBed.resetTestingModule();
  const register = vi.fn();
  TestBed.configureTestingModule({ providers: [{ provide: MenuBadgeService, useValue: { register } }, { provide: ThreadsApiService, useValue: { searchThreads: search } }] });
  return { svc: TestBed.inject(AwaitingThreadsService), register };
}

describe('AwaitingThreadsService', () => {
  it('đăng ký badge menu và cập nhật qua set', () => {
    const { svc, register } = setup(vi.fn());
    expect(register).toHaveBeenCalledWith('tradeBot.awaitingThreads', expect.anything());
    svc.set(4);
    expect(svc.count()).toBe(4);
  });

  it('refresh lấy số luồng chờ AI từ totalElements của danh sách đã lọc theo trạng thái', () => {
    const search = vi.fn().mockReturnValue(of({ totalElements: 9 }));
    const { svc } = setup(search);
    svc.refresh();
    expect(search).toHaveBeenCalledWith({ status: 'AWAITING_AI', size: 1 });
    expect(svc.count()).toBe(9);
  });

  it('refresh lỗi → giữ số cũ', () => {
    const { svc } = setup(vi.fn().mockReturnValue(throwError(() => new Error('x'))));
    svc.set(2);
    svc.refresh();
    expect(svc.count()).toBe(2);
  });
});
