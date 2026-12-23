import { ChangeDetectionStrategy, Component, EventEmitter, Input, Output } from '@angular/core';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'destructive' | 'destructive-outline' | 'ai';
export type ButtonSize = 'sm' | 'md' | 'lg';

@Component({
  selector: 'app-button',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './button.html',
  styleUrl: './button.css',
})
export class Button {
  @Input() label?: string;
  @Input() icon?: string;
  @Input() type: 'button' | 'submit' | 'reset' = 'button';
  @Input() variant: ButtonVariant = 'primary';
  @Input() size: ButtonSize = 'md';
  @Input() iconOnly = false;
  /** Nút rộng hết khung chứa. */
  @Input() block = false;
  @Input() loading = false;
  @Input() disabled = false;
  @Input() ariaLabel?: string;
  @Input() tooltip?: string;
  @Input() styleClass?: string;
  @Input() pressed?: boolean;
  @Input() shortcut?: string;

  @Output() buttonClick = new EventEmitter<void>();

  get resolvedAriaLabel(): string | null {
    return this.ariaLabel || this.tooltip || (this.iconOnly ? this.label : undefined) || null;
  }

  get shortcutKeys(): string[] {
    return this.shortcut ? this.shortcut.split('+').map((k) => k.trim()) : [];
  }

  get computedClasses(): string[] {
    const classes = ['app-button', `app-button--${this.variant}`, `app-button--${this.size}`];
    if (this.iconOnly || (!this.label && !!this.icon)) {
      classes.push('app-button--icon-only');
    }
    if (this.block) {
      classes.push('app-button--block');
    }
    if (this.styleClass) {
      classes.push(this.styleClass);
    }
    return classes;
  }

  onClick(event: Event): void {
    if (this.disabled || this.loading) {
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    this.buttonClick.emit();
  }
}
