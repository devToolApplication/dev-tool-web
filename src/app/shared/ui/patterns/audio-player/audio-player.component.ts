import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

/** Trình phát một file audio đã có sẵn URL; nút đóng để nơi dùng giải phóng URL. */
@Component({
  selector: 'app-audio-player',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="audio-player" role="region" [attr.aria-label]="title()">
      <strong class="audio-player__title">{{ title() }}</strong>
      <audio class="audio-player__media" controls autoplay [attr.src]="src()" [attr.aria-label]="title()"></audio>
      <app-button variant="ghost" size="sm" icon="pi pi-times" label="shared.drawer.close" (buttonClick)="closed.emit()"></app-button>
    </div>
  `,
  styles: `
    .audio-player {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 0.5rem 0.75rem;
      padding: 0.75rem;
      background: var(--app-card-bg);
      border: 1px solid var(--app-border);
      border-radius: var(--app-radius-lg);
    }
    .audio-player__title { flex: 1 1 100%; overflow-wrap: anywhere; }
    .audio-player__media { flex: 1 1 14rem; min-width: 0; }
  `,
})
export class AudioPlayerComponent {
  readonly src = input.required<string>();
  /** Tên đã dịch, ví dụ tên chương. */
  readonly title = input.required<string>();

  readonly closed = output<void>();
}
