import { DOCUMENT } from '@angular/common';
import { Injectable, inject } from '@angular/core';
import { distinctUntilChanged, fromEvent, map, startWith } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class DocumentVisibilityService {
  private readonly document = inject(DOCUMENT);

  readonly isVisible$ = fromEvent(this.document, 'visibilitychange').pipe(
    map(() => !this.document.hidden),
    startWith(!this.document.hidden),
    distinctUntilChanged(),
  );
}
