import { describe, expect, it } from 'vitest';
import { toPublicationRequest, toPublicationView, toPublishResult } from './publication.mapper';
import type { PublicationForm } from './publication.model';

const form: PublicationForm = {
  title: '  Kiếm Đạo ',
  author: ' Vong Ngữ ',
  summary: ' Tóm tắt ',
  status: 'COMPLETED',
  coverColor: '#112233',
  rightsCleared: true,
};

describe('publication mapper', () => {
  it('reads what the service leaves out as not there', () => {
    expect(toPublicationView({ rightsStatus: 'UNKNOWN', readerAvailable: true })).toEqual({
      publication: null,
      rightsStatus: 'UNKNOWN',
      published: null,
      readerAvailable: true,
    });
  });

  it('reads the saved details and what is on the web', () => {
    const publication = {
      title: 'A',
      author: 'B',
      summary: '',
      status: 'ONGOING' as const,
      coverColor: '#000000',
    };
    const published = { slug: 'a', chapterCount: 3, updatedAt: '2026-12-23T00:00:00.000Z' };
    expect(
      toPublicationView({ publication, rightsStatus: 'CLEARED', published, readerAvailable: true }),
    ).toEqual({
      publication,
      rightsStatus: 'CLEARED',
      published,
      readerAvailable: true,
    });
  });

  it('reads a publish that sent everything as not stopped', () => {
    expect(toPublishResult({ slug: 'a', chapterCount: 2, sent: 2, remaining: 0 })).toEqual({
      slug: 'a',
      chapterCount: 2,
      sent: 2,
      remaining: 0,
      stopped: null,
    });
    expect(
      toPublishResult({
        slug: 'a',
        chapterCount: 0,
        sent: 0,
        remaining: 0,
        stopped: { number: 1, reason: 'NOT_APPROVED' },
      }).stopped,
    ).toEqual({
      number: 1,
      reason: 'NOT_APPROVED',
    });
  });

  it('sends the trimmed details and clears the rights only when confirmed', () => {
    expect(toPublicationRequest(form, 'UNKNOWN')).toEqual({
      title: 'Kiếm Đạo',
      author: 'Vong Ngữ',
      summary: 'Tóm tắt',
      status: 'COMPLETED',
      coverColor: '#112233',
      rightsStatus: 'CLEARED',
    });
  });

  it('takes a confirmation back, and leaves other rights states alone', () => {
    const unticked = { ...form, rightsCleared: false };
    expect(toPublicationRequest(unticked, 'CLEARED').rightsStatus).toBe('UNKNOWN');
    expect(toPublicationRequest(unticked, 'RESTRICTED')).not.toHaveProperty('rightsStatus');
  });
});
