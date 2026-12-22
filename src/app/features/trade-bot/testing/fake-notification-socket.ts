import { signal } from '@angular/core';
import { Subject } from 'rxjs';

export function fakeNotificationSocket() {
  const events$ = new Subject<{ event: { resource: { kind: string; id: string } } }>();
  const reconnected$ = new Subject<void>();
  return {
    status: signal('connected'),
    events$,
    reconnected$,
    emit: (kind: string, id: string) => events$.next({ event: { resource: { kind, id } } }),
  };
}
