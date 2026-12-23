import type { FormErrors, PublicationForm, PublicationView } from '../../models/publication.model';

const DEFAULT_COVER_COLOR = '#1F3A5F';
const COLOR = /^#[0-9A-Fa-f]{6}$/;

export interface NovelDefaults {
  readonly title: string;
  readonly author: string;
}

export function toPublicationForm(
  view: PublicationView | null,
  novel: NovelDefaults,
): PublicationForm {
  const saved = view?.publication;
  return {
    title: saved?.title ?? novel.title,
    author: saved?.author ?? novel.author,
    summary: saved?.summary ?? '',
    status: saved?.status ?? 'ONGOING',
    coverColor: saved?.coverColor ?? DEFAULT_COVER_COLOR,
    rightsCleared: view?.rightsStatus === 'CLEARED',
  };
}

const outside = (value: string, max: number) => !value.trim() || value.trim().length > max;

/** Cùng giới hạn với web đọc; `publishing` mới bắt buộc xác nhận quyền. */
export function toFormErrors(form: PublicationForm, publishing: boolean): FormErrors {
  const key = 'novelTranslate.publish.error.';
  return {
    ...(outside(form.title, 200) ? { title: `${key}title` } : {}),
    ...(outside(form.author, 100) ? { author: `${key}author` } : {}),
    ...(form.summary.trim().length > 5000 ? { summary: `${key}summary` } : {}),
    ...(COLOR.test(form.coverColor) ? {} : { coverColor: `${key}coverColor` }),
    ...(publishing && !form.rightsCleared ? { rightsCleared: `${key}rights` } : {}),
  };
}
