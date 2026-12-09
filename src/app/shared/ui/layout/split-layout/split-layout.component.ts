import { BreakpointObserver } from '@angular/cdk/layout';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

export type SplitAsideWidth = 'sm' | 'md' | 'lg';
export type SplitBreakpoint = 'lg' | 'xl';

const BREAKPOINT_QUERY: Record<SplitBreakpoint, string> = {
  lg: '(min-width: 1024px)',
  xl: '(min-width: 1280px)',
};

@Component({
  selector: 'app-split-layout',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './split-layout.component.html',
  styleUrl: './split-layout.component.css',
})
export class SplitLayoutComponent implements OnInit {
  private readonly breakpoints = inject(BreakpointObserver);
  private readonly destroyRef = inject(DestroyRef);

  readonly asideWidth = input<SplitAsideWidth>('md');
  readonly breakpoint = input<SplitBreakpoint>('xl');
  readonly stickyAside = input(true);

  readonly wideChange = output<boolean>();
  readonly wide = signal(false);
  readonly asideClass = computed(() => `split--aside-${this.asideWidth()}`);

  private subscribedQuery: string | null = null;

  ngOnInit(): void {
    this.observe(BREAKPOINT_QUERY[this.breakpoint()]);
  }

  private observe(query: string): void {
    if (this.subscribedQuery === query) {
      return;
    }
    this.subscribedQuery = query;
    this.breakpoints
      .observe(query)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((state) => {
        if (this.subscribedQuery !== query) {
          return;
        }
        if (this.wide() !== state.matches) {
          this.wide.set(state.matches);
          this.wideChange.emit(state.matches);
        }
      });
  }
}
