import { describe, expect, it } from 'vitest';
import { toFormErrors, toPublicationForm } from './publish-tab.vm';

const view = { publication: null, rightsStatus: 'UNKNOWN', published: null, readerAvailable: true };
const valid = {
  title: 'A',
  author: 'B',
  summary: '',
  status: 'ONGOING' as const,
  coverColor: '#1F3A5F',
  rightsCleared: true,
};

describe('toPublicationForm', () => {
  it('starts from the novel when nothing was saved', () => {
    expect(toPublicationForm(view, { title: 'Truyện A', author: 'Tác giả' })).toEqual({
      title: 'Truyện A',
      author: 'Tác giả',
      summary: '',
      status: 'ONGOING',
      coverColor: '#1F3A5F',
      rightsCleared: false,
    });
  });

  it('shows the saved details over the novel', () => {
    const publication = {
      title: 'Đã lưu',
      author: 'X',
      summary: 'S',
      status: 'COMPLETED' as const,
      coverColor: '#000000',
    };
    expect(
      toPublicationForm(
        { ...view, publication, rightsStatus: 'CLEARED' },
        { title: 'Gốc', author: '' },
      ),
    ).toEqual({
      ...publication,
      rightsCleared: true,
    });
  });
});

describe('toFormErrors', () => {
  it('passes a complete form', () => {
    expect(toFormErrors(valid, true)).toEqual({});
  });

  it('names each field the reader site would refuse', () => {
    const errors = toFormErrors(
      {
        ...valid,
        title: ' ',
        author: 'x'.repeat(101),
        summary: 'x'.repeat(5001),
        coverColor: 'blue',
      },
      false,
    );
    expect(Object.keys(errors).sort()).toEqual(['author', 'coverColor', 'summary', 'title']);
  });

  it('asks for the rights confirmation only to publish', () => {
    const unticked = { ...valid, rightsCleared: false };
    expect(toFormErrors(unticked, false)).toEqual({});
    expect(toFormErrors(unticked, true)).toEqual({
      rightsCleared: 'novelTranslate.publish.error.rights',
    });
  });
});
