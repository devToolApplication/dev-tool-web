import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { Observable, map, switchMap, tap } from 'rxjs';
import { PublicationApiService } from '../../api/publication-api.service';
import { toPublicationRequest } from '../../models/publication.mapper';
import type {
  FormErrors,
  PublicationForm,
  PublicationRequest,
  PublicationView,
  PublishNotice,
  PublishResult,
} from '../../models/publication.model';
import { ContextTab } from '../context-tab';
import { toFormErrors, toPublicationForm } from './publish-tab.vm';

/** Đăng truyện đã dịch lên web đọc. */
@Component({
  selector: 'nt-publish-tab',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './publish-tab.component.html',
  styleUrl: './publish-tab.component.css',
})
export class PublishTabComponent extends ContextTab<PublicationView> {
  private readonly api = inject(PublicationApiService);

  /** Điền sẵn khi truyện chưa có thông tin đăng. */
  readonly defaultTitle = input('');
  readonly defaultAuthor = input('');
  readonly storyLayout = input(false);

  protected readonly loadFailed = 'novelTranslate.publish.loadFailed';
  protected readonly view = signal<PublicationView | null>(null);
  protected readonly errors = signal<FormErrors>({});
  protected readonly notice = signal<PublishNotice | null>(null);
  protected readonly confirming = signal(false);
  /** Chỉ phần người dùng đã sửa, để tải lại không đè mất. */
  private readonly draft = signal<Partial<PublicationForm>>({});

  private readonly saved = computed(() =>
    toPublicationForm(this.view(), { title: this.defaultTitle(), author: this.defaultAuthor() }),
  );
  protected readonly form = computed<PublicationForm>(() => ({ ...this.saved(), ...this.draft() }));
  protected readonly dirty = computed(() => {
    const saved = this.saved();
    const edits = Object.entries(this.draft()) as [keyof PublicationForm, unknown][];
    return !this.view()?.publication || edits.some(([field, value]) => saved[field] !== value);
  });

  protected fetch(): Observable<PublicationView> {
    return this.api.get(this.novelId());
  }

  protected show(view: PublicationView): void {
    this.view.set(view);
  }

  protected patch(change: Partial<PublicationForm>): void {
    this.draft.update((draft) => ({ ...draft, ...change }));
    this.errors.update((errors) =>
      Object.fromEntries(Object.entries(errors).filter(([field]) => !(field in change))),
    );
    this.notice.set(null);
  }

  protected save(): void {
    const request = this.validRequest(false);
    if (!request) return;
    this.run(this.api.save(this.novelId(), request), () => this.accept(request, { kind: 'saved' }));
  }

  /** Còn sửa dở thì lưu trước, để web luôn nhận đúng chữ đang thấy. */
  protected publish(): void {
    const request = this.validRequest(true);
    if (!request) return;
    const send = this.api.publish(this.novelId());
    const steps = this.dirty()
      ? this.api.save(this.novelId(), request).pipe(switchMap(() => send))
      : send;
    let result: PublishResult | null = null;
    this.run(
      steps.pipe(
        // Lỗi giữa chừng vẫn có thể đã đăng được vài chương nên đọc lại trạng thái.
        tap({ next: (value) => (result = value), error: () => this.load() }),
        map(() => undefined),
      ),
      () => this.accept(request, result && { kind: 'published', result }),
    );
  }

  protected unpublish(): void {
    this.confirming.set(false);
    this.notice.set(null);
    this.run(this.api.unpublish(this.novelId()), () => {
      this.view.update((view) => view && { ...view, published: null });
      this.notice.set({ kind: 'unpublished' });
    });
  }

  private validRequest(publishing: boolean): PublicationRequest | null {
    const errors = toFormErrors(this.form(), publishing);
    this.errors.set(errors);
    const valid = Object.keys(errors).length === 0;
    this.notice.set(valid ? null : { kind: 'invalid' });
    return valid ? toPublicationRequest(this.form(), this.view()?.rightsStatus ?? 'UNKNOWN') : null;
  }

  /** Ghi ngay bản vừa lưu để ô nhập không chớp về giá trị cũ trong lúc tải lại. */
  private accept(request: PublicationRequest, notice: PublishNotice | null): void {
    const { rightsStatus, ...publication } = request;
    this.view.update(
      (view) => view && { ...view, publication, rightsStatus: rightsStatus ?? view.rightsStatus },
    );
    this.draft.set({});
    this.notice.set(notice);
  }
}
