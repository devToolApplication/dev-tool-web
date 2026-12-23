import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { NovelTranslateModule } from '../../novel-translate.module';
import type { PublicationView, PublishNotice } from '../../models/publication.model';
import { dom } from '../../testing/dom';
import { PublicationStatusComponent } from './publication-status.component';

const published = { slug: 'kiem-dao', chapterCount: 12, updatedAt: '2026-12-23T03:00:00.000Z' };
const base: PublicationView = {
  publication: null,
  rightsStatus: 'UNKNOWN',
  published: null,
  readerAvailable: true,
};

function setup(
  view: Partial<PublicationView> = {},
  options: { notice?: PublishNotice; canWrite?: boolean } = {},
) {
  TestBed.resetTestingModule();
  TestBed.configureTestingModule({ imports: [NovelTranslateModule] });
  const fixture = TestBed.createComponent(PublicationStatusComponent);
  fixture.componentRef.setInput('view', { ...base, ...view });
  fixture.componentRef.setInput('notice', options.notice ?? null);
  fixture.componentRef.setInput('canWrite', options.canWrite ?? true);
  const sent: string[] = [];
  fixture.componentInstance.publish.subscribe(() => sent.push('publish'));
  fixture.componentInstance.unpublish.subscribe(() => sent.push('unpublish'));
  const page = dom(fixture);
  page.settle();
  return { sent, ...page };
}

describe('PublicationStatusComponent', () => {
  it('offers to publish a story that is not on the web yet', () => {
    const { text, buttons, click, sent } = setup();
    expect(text()).toContain('Truyện chưa có trên web đọc.');
    expect(buttons('Gỡ khỏi web')).toHaveLength(0);
    click('Đăng lên web');
    expect(sent).toEqual(['publish']);
  });

  it('says what is on the web and offers the new chapters or taking it down', () => {
    const { text, click, sent } = setup({ published });
    expect(text()).toContain('12 chương đang trên web');
    expect(text()).toContain('/kiem-dao');
    click('Đăng chương mới');
    click('Gỡ khỏi web');
    expect(sent).toEqual(['publish', 'unpublish']);
  });

  it('warns that a story without chapters is not visible to readers', () => {
    expect(setup({ published: { ...published, chapterCount: 0 } }).text()).toContain(
      'người đọc chưa thấy',
    );
  });

  it('blocks publishing while the reader site cannot be reached, and says why', () => {
    const { text, buttons } = setup({ readerAvailable: false });
    expect(text()).toContain('Chưa kết nối được web đọc.');
    expect(buttons('Đăng lên web')[0].disabled).toBe(true);
  });

  it('has no actions for someone who can only read', () => {
    const { buttons } = setup({ published }, { canWrite: false });
    expect(buttons('Đăng')).toHaveLength(0);
    expect(buttons('Gỡ')).toHaveLength(0);
  });

  it('tells how a publish went: sent, where it stopped, what is left', () => {
    const result = {
      slug: 'kiem-dao',
      chapterCount: 200,
      sent: 200,
      remaining: 5,
      stopped: { number: 206, reason: 'NOT_APPROVED' as const },
    };
    const { text } = setup({ published }, { notice: { kind: 'published', result } });
    expect(text()).toContain('200 chương vừa đăng');
    expect(text()).toContain('5 chương nữa đang chờ');
    expect(text()).toContain('Dừng ở chương 206: chưa được duyệt');
  });

  it('says so when there was no new chapter to send', () => {
    const result = { slug: 'kiem-dao', chapterCount: 12, sent: 0, remaining: 0, stopped: null };
    expect(setup({ published }, { notice: { kind: 'published', result } }).text()).toContain(
      'Không có chương mới để đăng.',
    );
  });
});
