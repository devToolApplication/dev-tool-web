import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { I18nService } from '@core/i18n/i18n.service';
import { ToastService } from '@core/notifications/toast.service';
import { of, throwError } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AudioApiService } from '../api/audio-api.service';
import type { AudioStatus, ChapterAudio } from '../models/audio.model';
import { AudioStore } from './audio.store';

const audio = (chapterId: string, status: AudioStatus): ChapterAudio => ({ chapterId, status, stale: false });

describe('AudioStore', () => {
  const api = { list: vi.fn(), queue: vi.fn(), cancel: vi.fn(), download: vi.fn() };
  const toast = { success: vi.fn(), error: vi.fn(), info: vi.fn() };
  let store: AudioStore;
  const revoke = vi.fn();

  beforeEach(() => {
    vi.useFakeTimers();
    vi.resetAllMocks();
    URL.createObjectURL = vi.fn(() => 'blob:1');
    URL.revokeObjectURL = revoke;
    api.list.mockReturnValue(of([audio('1', 'DONE')]));
    TestBed.configureTestingModule({
      providers: [
        AudioStore,
        { provide: AudioApiService, useValue: api },
        { provide: ToastService, useValue: toast },
        { provide: I18nService, useValue: { t: (key: string) => key } },
      ],
    });
    store = TestBed.inject(AudioStore);
  });
  afterEach(() => vi.useRealTimers());

  it('chỉ làm mới mỗi 30 giây khi còn chương đang chờ', () => {
    api.list.mockReturnValueOnce(of([audio('1', 'QUEUED')]));
    store.load('n1');
    expect(store.byChapter().get('1')?.status).toBe('QUEUED');
    vi.advanceTimersByTime(30_000);
    expect(api.list).toHaveBeenCalledTimes(2);
    vi.advanceTimersByTime(120_000);
    expect(api.list).toHaveBeenCalledTimes(2);
  });

  it('lần làm mới lỗi thì giữ dữ liệu cũ và thử lại', () => {
    api.list.mockReturnValueOnce(of([audio('1', 'CASTING')]));
    store.load('n1');
    api.list.mockReturnValueOnce(throwError(() => new HttpErrorResponse({ status: 500 })));
    vi.advanceTimersByTime(30_000);
    expect(store.byChapter().get('1')?.status).toBe('CASTING');
    vi.advanceTimersByTime(30_000);
    expect(api.list).toHaveBeenCalledTimes(3);
  });

  it('huỷ Angular thì thôi làm mới', () => {
    api.list.mockReturnValue(of([audio('1', 'QUEUED')]));
    store.load('n1');
    TestBed.resetTestingModule();
    vi.advanceTimersByTime(60_000);
    expect(api.list).toHaveBeenCalledTimes(1);
  });

  it('convert: báo số chương đã xếp và bỏ qua, rồi tải lại', () => {
    api.queue.mockReturnValue(of({ queued: ['1'], skipped: [{ chapterId: '2', reason: 'ALREADY_QUEUED' }] }));
    const done = vi.fn();
    store.load('n1');
    store.convert(['1', '2'], done);
    expect(api.queue).toHaveBeenCalledWith('n1', ['1', '2']);
    expect(toast.success).toHaveBeenCalledWith('novelTranslate.audio.queued 1, novelTranslate.audio.skipped 1');
    expect(done).toHaveBeenCalled();
    expect(api.list).toHaveBeenCalledTimes(2);
    expect(store.busy()).toBe(false);
  });

  it('convert lỗi: hiện thông báo của BE, không xoá lựa chọn', () => {
    api.queue.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 409, error: { errorMessage: 'chưa cài giọng' } })));
    const done = vi.fn();
    store.load('n1');
    store.convert(['1'], done);
    expect(toast.error).toHaveBeenCalledWith('chưa cài giọng');
    expect(done).not.toHaveBeenCalled();
  });

  it('cancel: nói rõ số chương đang đọc nên không huỷ được', () => {
    api.cancel.mockReturnValue(of({ cancelled: ['1'], running: ['2', '3'] }));
    store.load('n1');
    store.cancel(['1', '2', '3'], () => undefined);
    expect(toast.info).toHaveBeenCalledWith('novelTranslate.audio.cancelled 1, novelTranslate.audio.stillRunning 2');
  });

  it('nghe: tạo object URL và thu hồi khi đóng hoặc mở chương khác', () => {
    api.download.mockReturnValue(of(new Blob(['x'])));
    store.listen('f1', 'Chương 1');
    expect(store.player()).toEqual({ src: 'blob:1', title: 'Chương 1' });
    store.listen('f2', 'Chương 2');
    expect(revoke).toHaveBeenCalledTimes(1);
    store.closePlayer();
    expect(revoke).toHaveBeenCalledTimes(2);
    expect(store.player()).toBeNull();
  });
});
