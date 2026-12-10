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

  it('refresh lấy số đếm AWAITING_AI từ counts, không có counts thì dùng totalElements', () => {
    const { svc } = setup(vi.fn().mockReturnValue(of({ counts: { AWAITING_AI: 7 }, totalElements: 9 })));
    svc.refresh();
    expect(svc.count()).toBe(7);
    const b = setup(vi.fn().mockReturnValue(of({ totalElements: 9 })));
    b.svc.refresh();
    expect(b.svc.count()).toBe(9);
  });

  it('refresh lỗi → giữ số cũ', () => {
    const { svc } = setup(vi.fn().mockReturnValue(throwError(() => new Error('x'))));
    svc.set(2);
    svc.refresh();
    expect(svc.count()).toBe(2);
  });
});
