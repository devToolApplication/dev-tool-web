import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { Observable, defer, of, throwError } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { PermissionService } from '@core/auth/permission.service';
import { PublicationApiService } from '../../api/publication-api.service';
import type { PublicationView } from '../../models/publication.model';
import { NovelTranslateModule } from '../../novel-translate.module';
import { dom } from '../../testing/dom';
import { PublishTabComponent } from './publish-tab.component';

const publication = {
  title: 'Kiếm Đạo',
  author: 'Vong Ngữ',
  summary: '',
  status: 'ONGOING' as const,
  coverColor: '#1F3A5F',
};
const empty: PublicationView = {
  publication: null,
  rightsStatus: 'UNKNOWN',
  published: null,
  readerAvailable: true,
};
const ready: PublicationView = { ...empty, publication, rightsStatus: 'CLEARED' };
const result = { slug: 'kiem-dao', chapterCount: 2, sent: 2, remaining: 0, stopped: null };

function setup(
  options: { view?: PublicationView; write?: boolean; api?: Record<string, unknown> } = {},
) {
  const calls: string[] = [];
  // Như HttpClient: request chỉ đi khi có người subscribe.
  const sent = <T>(name: string, value: T) =>
    vi.fn(() => defer(() => (calls.push(name), of(value))));
  const api = {
    get: vi.fn((): Observable<PublicationView> => of(options.view ?? ready)),
    save: sent('save', undefined),
    publish: sent('publish', result),
    unpublish: sent('unpublish', undefined),
    ...options.api,
  };
  TestBed.resetTestingModule();
  TestBed.configureTestingModule({
    imports: [NovelTranslateModule],
    providers: [
      { provide: PublicationApiService, useValue: api },
      { provide: PermissionService, useValue: { has: () => options.write !== false } },
    ],
  });
  const fixture = TestBed.createComponent(PublishTabComponent);
  fixture.componentRef.setInput('novelId', 'n1');
  fixture.componentRef.setInput('defaultTitle', 'Tên gốc');
  const page = dom(fixture);
  page.settle();
  return { api, calls, fixture, ...page };
}

describe('PublishTabComponent', () => {
  it('publishes saved details without saving them again', () => {
    const { click, calls, text } = setup();
    click('Đăng lên web');
    expect(calls).toEqual(['publish']);
    expect(text()).toContain('2 chương vừa đăng');
  });

  it('saves what was changed before publishing', () => {
    const { click, type, api, calls } = setup();
    type('Tên truyện trên web', 'Kiếm Đạo Độc Tôn');
    click('Đăng lên web');
    expect(calls).toEqual(['save', 'publish']);
    expect(api.save).toHaveBeenCalledWith(
      'n1',
      expect.objectContaining({ title: 'Kiếm Đạo Độc Tôn', rightsStatus: 'CLEARED' }),
    );
  });

  it('keeps the button and shows what is missing instead of sending a bad form', () => {
    const { click, calls, text } = setup({ view: empty });
    click('Đăng lên web');
    expect(calls).toEqual([]);
    expect(text()).toContain('Nhập tên tác giả');
    expect(text()).toContain('Cần xác nhận được phép đăng');
    expect(text()).toContain('Xem lại các ô được đánh dấu');
  });

  it('saves the details alone, then says so', () => {
    const { click, type, calls, buttons, text } = setup({ view: empty });
    type('Tác giả', 'Vong Ngữ');
    click('Lưu thông tin');
    expect(calls).toEqual(['save']);
    expect(text()).toContain('Đã lưu thông tin.');
    expect(buttons('Lưu thông tin')).toHaveLength(1);
  });

  it('has nothing to save until something changes', () => {
    expect(setup().buttons('Lưu thông tin')[0].disabled).toBe(true);
  });

  it('keeps what was typed and shows the service message when publishing fails', () => {
    const { click, type, api, fixture, text } = setup({
      api: {
        publish: vi.fn(() =>
          throwError(
            () =>
              new HttpErrorResponse({
                status: 502,
                error: { errorMessage: 'reader service failed' },
              }),
          ),
        ),
      },
    });
    type('Tên truyện trên web', 'Tên mới');
    click('Đăng lên web');
    expect(text()).toContain('reader service failed');
    expect(fixture.componentInstance['form']().title).toBe('Tên mới');
    // Some chapters may have gone through, so the state is read again.
    expect(api.get).toHaveBeenCalledTimes(2);
  });

  it('asks before taking the story off the web', () => {
    const { click, calls, text } = setup({
      view: { ...ready, published: { slug: 'kiem-dao', chapterCount: 2, updatedAt: null } },
    });
    click('Gỡ khỏi web');
    expect(calls).toEqual([]);
    expect(text()).toContain('Gỡ truyện khỏi web đọc?');
    click('Gỡ truyện');
    expect(calls).toEqual(['unpublish']);
    expect(text()).toContain('Đã gỡ truyện khỏi web đọc.');
  });

  it('shows a failed load as an error', () => {
    const { text } = setup({ api: { get: vi.fn(() => throwError(() => new Error('x'))) } });
    expect(text()).toContain('Không tải được thông tin đăng truyện.');
  });

  it('is read only without NOVEL_TRANSLATE_CONFIG_WRITE', () => {
    const { buttons } = setup({ write: false });
    expect(buttons('Đăng')).toHaveLength(0);
    expect(buttons('Lưu')).toHaveLength(0);
  });
});
