import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';

/** Bìa truyện; không có ảnh hoặc ảnh lỗi thì hiện chữ đầu của tên. */
@Component({
  selector: 'nt-cover',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (url() && failed() !== url()) {
      <img
        [src]="url()"
        alt=""
        loading="lazy"
        referrerpolicy="no-referrer"
        (error)="failed.set(url())"
      />
    } @else {
      <span aria-hidden="true">{{ initials() }}</span>
    }
  `,
  styles: `
    :host {
      display: flex;
      flex: none;
      width: 4.5rem;
      height: 6rem;
      overflow: hidden;
      border-radius: var(--app-radius-md);
      border: 1px solid var(--app-border);
      background: var(--app-surface-soft);
      align-items: center;
      justify-content: center;
    }
    img {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }
    span {
      font-weight: 700;
      font-size: 1.25rem;
      color: var(--app-text-muted);
    }
  `,
})
export class CoverComponent {
  readonly url = input<string | undefined>();
  readonly title = input('');
  protected readonly failed = signal<string | undefined>(undefined);
  protected readonly initials = computed(() =>
    this.title()
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((word) => word[0] ?? '')
      .join('')
      .toUpperCase(),
  );
}
