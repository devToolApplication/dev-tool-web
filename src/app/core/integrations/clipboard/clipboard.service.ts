import { Injectable, inject } from '@angular/core';
import { Clipboard } from '@angular/cdk/clipboard';

@Injectable({ providedIn: 'root' })
export class ClipboardService {
  private readonly clipboard = inject(Clipboard);

  copyText(value: string): boolean {
    return this.clipboard.copy(value);
  }
}
