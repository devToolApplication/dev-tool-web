import type {
  PublicationForm,
  PublicationRequest,
  PublicationView,
  PublicationViewDto,
  PublishResult,
  PublishResultDto,
} from './publication.model';

export function toPublicationView(dto: PublicationViewDto): PublicationView {
  return {
    publication: dto.publication ?? null,
    rightsStatus: dto.rightsStatus,
    published: dto.published ?? null,
    readerAvailable: dto.readerAvailable,
  };
}

export function toPublishResult(dto: PublishResultDto): PublishResult {
  return {
    slug: dto.slug,
    chapterCount: dto.chapterCount,
    sent: dto.sent,
    remaining: dto.remaining,
    stopped: dto.stopped ?? null,
  };
}

export function toPublicationRequest(
  form: PublicationForm,
  rightsStatus: string,
): PublicationRequest {
  const request: PublicationRequest = {
    title: form.title.trim(),
    author: form.author.trim(),
    summary: form.summary.trim(),
    status: form.status,
    coverColor: form.coverColor,
  };
  if (form.rightsCleared) return { ...request, rightsStatus: 'CLEARED' };
  // Bỏ tick chỉ rút lại xác nhận; trạng thái quyền khác (nếu có) giữ nguyên.
  return rightsStatus === 'CLEARED' ? { ...request, rightsStatus: 'UNKNOWN' } : request;
}
