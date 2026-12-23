import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { NovelTranslateModule } from '../../novel-translate.module';
import type { PublicationForm } from '../../models/publication.model';
import { dom } from '../../testing/dom';
import { PublicationFormComponent } from './publication-form.component';

const form: PublicationForm = {
  title: '',
  author: '',
  summary: '',
  status: 'ONGOING',
  coverColor: '#1F3A5F',
  rightsCleared: false,
};

function setup() {
  TestBed.resetTestingModule();
  TestBed.configureTestingModule({ imports: [NovelTranslateModule] });
  const fixture = TestBed.createComponent(PublicationFormComponent);
  fixture.componentRef.setInput('form', form);
  const patches: Partial<PublicationForm>[] = [];
  fixture.componentInstance.patch.subscribe((p) => patches.push(p));
  const view = dom(fixture);
  view.settle();
  return { fixture, patches, ...view };
}

describe('PublicationFormComponent', () => {
  it('reports what the person types, field by field', () => {
    const { type, patches } = setup();
    type('Tên truyện trên web', 'Kiếm Đạo');
    type('Tác giả', 'Vong Ngữ');
    expect(patches).toEqual([{ title: 'Kiếm Đạo' }, { author: 'Vong Ngữ' }]);
  });

  it('shows the error under its field', () => {
    const { fixture, settle, text } = setup();
    fixture.componentRef.setInput('errors', { title: 'novelTranslate.publish.error.title' });
    settle();
    expect(text()).toContain('Nhập tên truyện (tối đa 200 ký tự).');
  });
});
